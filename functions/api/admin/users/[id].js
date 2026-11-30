import { hashPassword, requireRole } from '../../../_shared/auth.js';
import { passwordPolicyError } from '../../../_shared/password-policy.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../../_shared/http.js';

const roles = ['student', 'tutor', 'admissions', 'principal', 'admin', 'finance'];

export async function onRequestPatch({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('User service is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  const id = safeString(params?.id, 80);
  if (!id) return error('User ID is required.');
  let body;
  try { body = await readJson(request, 8192); } catch { return error('Invalid user details.'); }
  if (body.status !== undefined) {
    const status = safeString(body.status, 24).toLowerCase();
    if (!['active','suspended','deferred','dismissed'].includes(status)) {
      return error('Choose Active, Suspended, Deferred or Dismissed. Graduation and completion can only be confirmed through the authorized academic process.', 400);
    }
    const reason = safeString(body.reason, 1000).trim();
    const effectiveDate = safeString(body.effectiveDate, 10) || new Date().toISOString().slice(0,10);
    if (reason.length < 5) return error('A reason of at least five characters is required for every student status change.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || Number.isNaN(Date.parse(effectiveDate + 'T00:00:00Z'))) return error('Enter a valid effective date.');
    const target = await env.DB.prepare("SELECT id, role FROM users WHERE id = ?").bind(id).first();
    if (!target) return error('User account not found.', 404);
    if (target.role !== 'student') return error('Student status actions can only be applied to student accounts.', 409);
    if (id === access.user.id) return error('You cannot change your own account status.');
    await env.DB.prepare('UPDATE users SET status = ? WHERE id = ?').bind(status === 'active' ? 'active' : 'disabled', id).run();
    const profile = await env.DB.prepare('SELECT user_id FROM user_profiles WHERE user_id=?').bind(id).first();
    if (profile) await env.DB.prepare('UPDATE user_profiles SET student_status=?,lifecycle_status=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?').bind(status==='active'?'active':status==='suspended'?'suspended':'archived',status,id).run();
    else {
      const staffId = 'ST' + uuid().replace(/-/g,'').slice(0,8).toUpperCase();
      await env.DB.prepare("INSERT INTO user_profiles(user_id,staff_id,portal_role,student_status,lifecycle_status) VALUES(?,?,'student',?,?)").bind(id,staffId,status==='active'?'active':status==='suspended'?'suspended':'archived',status).run();
    }
    if (status !== 'active') await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
    const action = 'student_status_changed:' + status + '|effective:' + effectiveDate + '|reason:' + reason;
    await env.DB.prepare('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)')
      .bind(uuid(), access.user.id, action, 'user', id).run();
    return json({ updated: true, id, status, effectiveDate, reason, confirmed: true });
  }
  const current = await env.DB.prepare('SELECT id, role, email FROM users WHERE id = ?').bind(id).first();
  const currentProfile = await env.DB.prepare('SELECT staff_id, portal_role FROM user_profiles WHERE user_id = ?').bind(id).first();
  if (!current) return error('User account not found.', 404);

  const name = safeString(body.name, 120);
  const email = safeString(body.email, 254).toLowerCase();
  // An enrolled student account is permanently a student portal account. Admins may edit
  // the student's personal details, but cannot accidentally convert the account to staff.
  const isStudentAccount = current.role === 'student' || currentProfile?.portal_role === 'student';
  const role = isStudentAccount ? 'student' : safeString(body.role, 24);
  const nationalId = safeString(body.nationalId, 32);
  const dateOfBirth = safeString(body.dateOfBirth, 10);
  const joinedOn = safeString(body.joinedOn, 10);
  if (name.length < 2 || !roles.includes(role)) return error('Enter a valid name and portal role.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address.');
  if (email) {
    const duplicateEmail = await env.DB.prepare('SELECT id FROM users WHERE lower(email)=lower(?) AND id<>?').bind(email, id).first();
    if (duplicateEmail) return error('That email address is already used by another account.', 409);
  }
  if (id === access.user.id && role !== 'admin') return error('You cannot remove your own administrator access.');
  if (nationalId && !/^[A-Za-z0-9/-]{4,32}$/.test(nationalId)) return error('Enter a valid National ID or identity reference.');
  if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return error('Enter a valid date of birth.');
  if (joinedOn && !/^\d{4}-\d{2}-\d{2}$/.test(joinedOn)) return error('Enter a valid date joined.');

  const previousAccount = current;
  const nextEmail = email || String(previousAccount?.email || '');
  let staffId = currentProfile?.staff_id || '';
  if (!staffId) {
    const prefix = { admin: 'AD', principal: 'PR', finance: 'FN', admissions: 'AM', tutor: 'TU', student: 'ST' }[role] || 'ST';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = prefix + String(10000 + Math.floor(Math.random() * 90000));
      const duplicate = await env.DB.prepare('SELECT user_id FROM user_profiles WHERE staff_id = ?').bind(candidate).first();
      if (!duplicate) { staffId = candidate; break; }
    }
    if (!staffId) return error('A portal ID could not be assigned to this account. Please retry.', 503);
  }

  const statements = [
    env.DB.prepare('UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?')
      .bind(name, nextEmail, isStudentAccount ? 'student' : (role === 'finance' ? 'admissions' : role), id),
  ];
  if (email && email !== String(previousAccount?.email || '').toLowerCase()) {
    statements.push(env.DB.prepare('UPDATE enrollments SET email=? WHERE lower(email)=lower(?)').bind(nextEmail, previousAccount.email));
  }
  statements.push(env.DB.prepare(`
    INSERT INTO user_profiles (user_id, staff_id, portal_role, national_id, phone, date_of_birth, gender, citizenship, country, province,
      county, sub_county, constituency, ward, location, sub_location, department, job_title, employment_type, joined_on, address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET portal_role=excluded.portal_role, national_id=excluded.national_id, phone=excluded.phone,
      date_of_birth=excluded.date_of_birth, gender=excluded.gender, citizenship=excluded.citizenship, country=excluded.country,
      province=excluded.province, county=excluded.county, sub_county=excluded.sub_county, constituency=excluded.constituency, ward=excluded.ward,
      location=excluded.location, sub_location=excluded.sub_location, department=excluded.department, job_title=excluded.job_title,
      employment_type=excluded.employment_type, joined_on=excluded.joined_on, address=excluded.address, updated_at=CURRENT_TIMESTAMP
  `).bind(
    id, staffId, role, nationalId || null, safeString(body.phone, 32) || null, dateOfBirth || null,
    safeString(body.gender, 30) || null, safeString(body.citizenship, 80) || null, 'Kenya', safeString(body.division, 100) || null,
    safeString(body.county, 100) || null, safeString(body.subCounty, 100) || null,
    safeString(body.constituency, 100) || safeString(body.subCounty, 100) || null,
    safeString(body.ward, 100) || null, safeString(body.location, 100) || null,
    safeString(body.subLocation, 100) || null, isStudentAccount ? null : (safeString(body.department, 100) || null),
    isStudentAccount ? null : (safeString(body.jobTitle, 120) || null),
    isStudentAccount ? null : (safeString(body.employmentType, 40) || null),
    isStudentAccount ? null : (joinedOn || null), safeString(body.address, 240) || null
  ));

  if (isStudentAccount) {
    const courseId = safeString(body.courseId, 80);
    if (courseId) {
      const course = await env.DB.prepare("SELECT id FROM courses WHERE id=? AND status='active'").bind(courseId).first();
      if (!course) return error('Choose an active course from the course catalogue.', 400);
    }
    const enrollmentFields = {
      full_name: name, email: nextEmail, phone: safeString(body.phone, 32), date_of_birth: dateOfBirth,
      identity_number: nationalId, gender: safeString(body.gender, 40),
      nationality: safeString(body.nationality, 80) || safeString(body.citizenship, 80),
      study_mode: safeString(body.studyMode, 40), education_level: safeString(body.educationLevel, 40),
      preferred_intake: safeString(body.preferredIntake, 40), experience: safeString(body.experience, 2000),
      county: safeString(body.county, 100), town: safeString(body.town, 100) || safeString(body.location, 100),
      address: safeString(body.address, 250), emergency_contact_name: safeString(body.emergencyContactName, 120),
      emergency_contact_phone: safeString(body.emergencyContactPhone, 32),
      emergency_contact_relationship: safeString(body.emergencyContactRelationship, 80),
      support_needs: safeString(body.supportNeeds, 2000),
    };
    statements.push(env.DB.prepare(`UPDATE enrollments SET
      full_name=?, email=?, phone=?, date_of_birth=?, identity_number=?, gender=?, nationality=?,
      course_id=COALESCE(NULLIF(?,''),course_id), study_mode=?, education_level=?, preferred_intake=?, experience=?,
      county=?, town=?, address=?, emergency_contact_name=?, emergency_contact_phone=?,
      emergency_contact_relationship=?, support_needs=?
      WHERE lower(email)=lower(?)
    `).bind(
      enrollmentFields.full_name, enrollmentFields.email, enrollmentFields.phone || null,
      enrollmentFields.date_of_birth || null, enrollmentFields.identity_number || null, enrollmentFields.gender || null,
      enrollmentFields.nationality || null, courseId, enrollmentFields.study_mode || null, enrollmentFields.education_level || null,
      enrollmentFields.preferred_intake || null, enrollmentFields.experience || null, enrollmentFields.county || null,
      enrollmentFields.town || null, enrollmentFields.address || null, enrollmentFields.emergency_contact_name || null,
      enrollmentFields.emergency_contact_phone || null, enrollmentFields.emergency_contact_relationship || null,
      enrollmentFields.support_needs || null, nextEmail
    ));
  }
  statements.push(env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
    .bind(uuid(), access.user.id, 'admin_user_profile_updated', 'user', id));

  try {
    // D1 batch is transactional: either the account, profile and enrollment details all save,
    // or none of them do. This prevents partial updates when one table rejects a field.
    await env.DB.batch(statements);
  } catch (cause) {
    const reference = uuid().slice(0, 8).toUpperCase();
    console.error('Admin user profile update failed:', reference, String(cause?.stack || cause));
    return error(`Student details could not be saved (reference ${reference}). No partial profile update was applied. Please retry or share this reference with Navstar support.`, 500);
  }
  return json({ updated: true, id, email: nextEmail });
}


export async function onRequestDelete({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('User service is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  const id = safeString(params?.id, 80);
  if (!id) return error('User ID is required.');
  if (id === access.user.id) return error('You cannot delete your own administrator account.');
  const target = await env.DB.prepare('SELECT id,role FROM users WHERE id=?').bind(id).first();
  if (!target) return error('Student account not found.', 404);
  if (target.role !== 'student') return error('This action is restricted to student accounts.', 409);
  // Keep enrolments, marks, certificates, fees and audit history intact.
  await env.DB.prepare("UPDATE users SET status='disabled' WHERE id=?").bind(id).run();
  await env.DB.prepare("UPDATE user_profiles SET student_status='archived',lifecycle_status='deleted',updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
    .bind(uuid(), access.user.id, 'student_account_deactivated_by_admin', 'user', id).run();
  return json({ id, deleted: true, status: 'deleted', recordsPreserved: true });
}


export async function onRequestPost({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('User service is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  const id = safeString(params?.id, 80);
  if (!id) return error('User ID is required.');
  let body;
  try { body = await readJson(request, 4096); } catch { return error('Invalid password reset request.'); }
  if (body.action !== 'reset_student_password') return error('Unsupported account action.', 400);
  if (id === access.user.id) return error('Use your own account security settings to change your password.');
  const target = await env.DB.prepare(`
    SELECT u.id,u.role,COALESCE(p.portal_role,u.role) AS portal_role
    FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE u.id=?
  `).bind(id).first();
  if (!target) return error('Student account not found.', 404);
  if (target.role !== 'student' || target.portal_role !== 'student') return error('Password resets through this action are restricted to student accounts.', 409);
  const password = String(body.password ?? '');
  const confirmPassword = String(body.confirmPassword ?? '');
  if (password !== '123456') {
    const policyError = passwordPolicyError(password);
    if (policyError) return error(policyError, 400);
    if (password !== confirmPassword) return error('The temporary passwords do not match.', 400);
  }
  const hashed = await hashPassword(password);
  try {
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=?,password_salt=?,must_change_password=1 WHERE id=?')
        .bind(hashed.hash,hashed.salt,id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id),
      env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
        .bind(uuid(),access.user.id,'admin_reset_student_password:temporary_password_requires_change','user',id),
    ]);
  } catch (cause) {
    console.error('Admin student password reset failed:',String(cause?.stack||cause));
    return error('The student password could not be reset. No change was confirmed; please retry.',500);
  }
  return json({ reset:true, temporaryPassword:password, mustChangePassword:true, message:'Temporary password set. The student must create a new password immediately after signing in.' });
}
