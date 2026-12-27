import { getSession } from '../_shared/auth.js';
import { error, isSameOrigin, json, normalizePhone, readJson, safeString, uuid } from '../_shared/http.js';
import { rateLimited } from '../_shared/rate-limit.js';
import { nextReference } from '../_shared/references.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const digest = async value => { const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)); return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join(''); };

async function currentIntake(DB) {
  const row = await DB.prepare("SELECT value FROM system_state WHERE key = 'admin-configuration'").first();
  let config = {}; try { config = JSON.parse(row?.value || '{}'); } catch {}
  const section = config['academic-intakes'] || {};
  const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const dateValues = Object.fromEntries(dateParts.map(part => [part.type, part.value]));
  const today = `${dateValues.year}-${dateValues.month}-${dateValues.day}`;
  const entries = String(section.intakes || '').split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts.length >= 3 && parts[0]);
  const mapped = entries.map(parts => ({ name: parts[0], enrollmentOpen: parts[1], enrollmentClose: parts[2], trainingStart: parts[3] || '', trainingEnd: parts[4] || '', graduationDate: parts[5] || '' }));
  if (!mapped.length && section.currentIntake) mapped.push({ name: section.currentIntake, enrollmentOpen: section.enrollmentOpen || '', enrollmentClose: section.enrollmentClose || '', trainingStart: section.trainingStart || '', trainingEnd: section.trainingEnd || '', graduationDate: section.graduationDate || '' });
  mapped.sort((a,b) => (a.enrollmentOpen || '9999-12-31').localeCompare(b.enrollmentOpen || '9999-12-31') || a.name.localeCompare(b.name));
  const open = mapped.find(item => item.enrollmentOpen && item.enrollmentClose && today >= item.enrollmentOpen && today <= item.enrollmentClose);
  const upcoming = mapped.filter(item => item.enrollmentOpen && item.enrollmentOpen > today)[0];
  return open ? { ...open, status: 'open' } : upcoming ? { ...upcoming, status: 'upcoming' } : mapped.length ? { ...mapped.slice().sort((a,b) => b.enrollmentClose.localeCompare(a.enrollmentClose))[0], status: 'closed' } : null;
}

async function enrollmentRules(DB) {
  const row = await DB.prepare("SELECT value FROM system_state WHERE key = 'admin-configuration'").first();
  try {
    const all = JSON.parse(row?.value || '{}');
    return all['enrollment-settings'] || {};
  } catch { return {}; }
}

async function existingStudentCourse(DB, { courseId, identityType, identityNumber, email, phone }) {
  if (!identityNumber && !email) return { identityFound:false, emailFound:false, hasStoredIdentity:false, contactsMatch:false, sameCourse:false, courseCount:0 };
  const row = await DB.prepare(`
    SELECT COUNT(DISTINCT CASE WHEN e.status IN ('submitted','under_review','accepted') THEN e.course_id END) AS course_count,
      MAX(CASE WHEN e.course_id = ? AND e.status IN ('submitted','under_review','accepted') THEN 1 ELSE 0 END) AS same_course,
      MAX(CASE WHEN lower(e.email)=lower(?) THEN 1 ELSE 0 END) AS email_found,
      MAX(CASE WHEN lower(e.email)=lower(?) AND COALESCE(NULLIF(e.phone,''),p.phone)=? THEN 1 ELSE 0 END) AS contacts_match,
      MAX(CASE WHEN e.identity_number IS NOT NULL OR p.national_id IS NOT NULL THEN 1 ELSE 0 END) AS has_stored_identity,
      MAX(CASE WHEN (e.identity_type=? AND upper(replace(e.identity_number,' ',''))=upper(?))
        OR (?='national-id' AND upper(replace(COALESCE(p.national_id,''),' ',''))=upper(?)) THEN 1 ELSE 0 END) AS identity_match
    FROM enrollments e
    LEFT JOIN users u ON lower(u.email)=lower(e.email)
    LEFT JOIN user_profiles p ON p.user_id=u.id
    WHERE ((? <> '' AND ((e.identity_type=? AND upper(replace(e.identity_number,' ',''))=upper(?))
      OR (?='national-id' AND upper(replace(COALESCE(p.national_id,''),' ',''))=upper(?))))
      OR (? <> '' AND lower(e.email)=lower(?)))
  `).bind(courseId,email||'',email||'',phone||'',identityType||'',identityNumber||'',identityType||'',identityNumber||'',
    identityNumber||'',identityType||'',identityNumber||'',identityType||'',identityNumber||'',email||'',email||'').first();
  return {
    identityFound:Number(row?.identity_match||0)===1,
    emailFound:Number(row?.email_found||0)===1,
    hasStoredIdentity:Number(row?.has_stored_identity||0)===1,
    contactsMatch:Number(row?.contacts_match||0)===1,
    sameCourse:Number(row?.same_course||0)===1,
    courseCount:Number(row?.course_count||0)
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Admissions service is not configured.', 503);
  if (await rateLimited(env.DB, request, 'enrollment', { maximum: 5, minutes: 30 })) return error('Too many applications from this connection. Try again later.', 429);

  let body;
  try { body = await readJson(request, 16384); } catch { return error('Invalid request body.'); }
  const intake = await currentIntake(env.DB);
  if (!intake || intake.status !== 'open') return error(intake?.status === 'upcoming' ? `Enrollment is not open yet. The next intake is ${intake.name}, opening ${intake.enrollmentOpen}.` : 'Enrollment is currently closed. Please check the next intake dates on the Courses page.', 403);
  const courseId = safeString(body.courseId, 80);
  const course = await env.DB.prepare('SELECT id, title, price FROM courses WHERE id = ? AND status = ?').bind(courseId, 'active').first();
  if (!course) return error('Selected course is not available.', 404);

  const fullName = safeString(body.fullName, 120);
  const email = safeString(body.email, 254).toLowerCase();
  const phone = normalizePhone(body.phone);
  const verificationToken = safeString(body.verificationToken, 120);
  const dateOfBirth = safeString(body.dateOfBirth, 10);
  const identityType = safeString(body.identityType, 30);
  const studyMode = safeString(body.studyMode, 40);
  const educationLevel = safeString(body.educationLevel, 40);
  const county = safeString(body.county, 80);
  const subCounty = safeString(body.subCounty, 80);
  const ward = safeString(body.ward, 80);
  const division = safeString(body.division, 80);
  const location = safeString(body.location, 80);
  const subLocation = safeString(body.subLocation, 80);
  const street = safeString(body.street, 160);
  const postalCode = safeString(body.postalCode, 20);
  const province = safeString(body.province, 80);
  const town = location;
  const emergencyContactName = safeString(body.emergencyContactName, 120);
  const emergencyContactPhone = normalizePhone(body.emergencyContactPhone);
  const consent = body.consent === true || body.consent === 'on';
  const birthTime = datePattern.test(dateOfBirth) ? new Date(`${dateOfBirth}T00:00:00Z`).getTime() : NaN;
  const age = Number.isFinite(birthTime) ? Math.floor((Date.now() - birthTime) / 31557600000) : -1;
  if (!['national-id','maisha-card','birth-certificate','passport'].includes(identityType) || !safeString(body.identityNumber, 80) || age < 18 || fullName.length < 2 || !emailPattern.test(email) || !phone || !datePattern.test(dateOfBirth) || !studyMode || !educationLevel || !county || !subCounty || !ward || !division || !location || !subLocation || !emergencyContactName || !emergencyContactPhone || !consent) {
    return error('Complete all required fields, including county, sub-county, ward, division, location and sub-location dropdowns.');
  }

  if (!verificationToken || verificationToken.length < 32) return error('Verify your email address and phone number before submitting this application.', 403);
  const verification = await env.DB.prepare(`SELECT id FROM enrollment_application_otps
    WHERE email = ? AND phone = ? AND verification_token_hash = ? AND verified_at IS NOT NULL
      AND consumed_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1`)
    .bind(email, phone, await digest(verificationToken), new Date().toISOString()).first();
  if (!verification) return error('Your contact verification has expired or has already been used. Request a new code and verify again.', 403);

  const identityNumber = safeString(body.identityNumber, 80).replace(/\s+/g, '');
  const identityDocumentKey = safeString(body.identityDocumentKey, 200);
  let educationDocumentKeys=[];
  try { const parsed=typeof body.educationDocumentKeys==='string'?JSON.parse(body.educationDocumentKeys):body.educationDocumentKeys; if(Array.isArray(parsed))educationDocumentKeys=parsed.filter(value=>typeof value==='string').slice(0,10); } catch {}
  const passportPhotoKey=safeString(body.passportPhotoKey,200);
  const documentKeys=[identityDocumentKey,passportPhotoKey,...educationDocumentKeys].filter(Boolean);
  // Supporting uploads are optional. If an applicant attaches files, validate
  // every supplied key and confirm the object exists before saving the application.
  if (documentKeys.length && !env.NAVSTAR_STORAGE) {
    return error('Secure document storage is temporarily unavailable. Remove the optional attachments and submit, or try again later.', 503);
  }
  for (const key of documentKeys) {
    if (!/^applications\/public\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/i.test(key) || !(await env.NAVSTAR_STORAGE.head(key))) {
      return error('One of your uploaded application documents is missing or invalid. Remove it and submit again, or upload it again.', 400);
    }
  }
  const rules = await enrollmentRules(env.DB);
  if (['national-id','maisha-card'].includes(identityType)) {
    const prefix = identityType === 'national-id' ? 'nationalId' : 'maishaCard';
    const minDigits = Number(rules[prefix + 'MinDigits'] ?? (identityType === 'national-id' ? 6 : 8));
    const maxDigits = Number(rules[prefix + 'MaxDigits'] ?? (identityType === 'national-id' ? 8 : 9));
    if (!Number.isInteger(minDigits) || !Number.isInteger(maxDigits) || minDigits < 1 || maxDigits < minDigits || maxDigits > 30) return error('The identity document digit range is not configured correctly. Contact Navstar Admissions.');
    if (!/^\d+$/.test(identityNumber) || identityNumber.length < minDigits || identityNumber.length > maxDigits) return error(`Your ${identityType.replace(/-/g,' ')} number must contain ${minDigits}–${maxDigits} digits.`);
  } else if (['birth-certificate','passport'].includes(identityType) && !/^[A-Za-z0-9]+$/.test(identityNumber)) {
    return error(`Enter a valid ${identityType.replace(/-/g,' ')} number using letters and numbers only.`);
  }
  const configuredPhoneDigits = Number(rules.phoneDigits || 10);
  const rawPhoneDigits = String(body.phone || '').replace(/\D/g, '');
  if (!Number.isInteger(configuredPhoneDigits) || configuredPhoneDigits < 9 || configuredPhoneDigits > 15 || ![configuredPhoneDigits - 1, configuredPhoneDigits, configuredPhoneDigits + 2].includes(rawPhoneDigits.length)) return error(`Enter a valid mobile number using ${configuredPhoneDigits} digits in local format or Kenyan international format.`);
  const studentRecord = await existingStudentCourse(env.DB, { courseId: course.id, identityType, identityNumber, email, phone });
  if (studentRecord.emailFound && studentRecord.hasStoredIdentity && !studentRecord.identityFound) return error('This email belongs to a student record with a different identity document. Contact Admissions to reconcile your record before applying.', 409);
  if (studentRecord.identityFound && !studentRecord.contactsMatch) return error('This identity is already registered with different contact details. Contact Admissions to verify your identity and update your registered phone or email before applying.', 409);
  if (rules.blockDuplicateCourseApplications !== false && studentRecord.sameCourse) return error(`Course (${course.title}) already exists for this identity. Please log in to your existing account.`, 409);
  if (rules.blockSuspendedEnrollments !== false) {
    const suspended = await env.DB.prepare(`SELECT 1 AS found FROM enrollments e JOIN users u ON lower(u.email)=lower(e.email) LEFT JOIN user_profiles p ON p.user_id=u.id WHERE ((e.identity_number=? OR p.national_id=?) OR lower(e.email)=lower(?)) AND lower(e.status)='suspended' LIMIT 1`).bind(identityNumber, identityNumber, email).first();
    if (suspended) return error('Your existing course is suspended. Resolve the suspension before applying for another course.', 409);
  }
  const maximumCourses = Number(rules.maximumCourses || 2);
  if (Number.isInteger(maximumCourses) && maximumCourses > 0 && studentRecord.courseCount >= maximumCourses) return error(`The student has reached the maximum of ${maximumCourses} active course(s) allowed by Navstar. Please log in to your existing account or contact Admissions.`, 409);

  const admissionFeeRow = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM course_fee_items WHERE course_id=? AND lower(item_name)='admission fee' AND active=1 AND due_stage='enrollment' AND required=1").bind(course.id).first();
  const amountDueNow = Number(admissionFeeRow?.total || 0);
  if (!Number.isSafeInteger(amountDueNow) || amountDueNow < 100 || amountDueNow > Number(course.price)) return error('The required Admission fee for this course must be configured between KSh 100 and the published course fee under Courses → Fee Structures before enrolment can proceed.', 409);

  const id = uuid();
  const displayRef = await nextReference(env.DB, 'ENR');
  await env.DB.prepare(`
    INSERT INTO enrollments (
      id, display_ref, course_id, full_name, email, phone, date_of_birth, identity_type, identity_number, gender, nationality,
      study_mode, education_level, preferred_intake, experience, county, town, address, sub_county, ward, location, sub_location,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, support_needs, consent
      , status, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'submitted', 'pending')
  `).bind(
    id, displayRef, course.id, fullName, email, phone, dateOfBirth, identityType, identityNumber || null,
    safeString(body.gender, 40) || null, safeString(body.nationality, 80) || null, studyMode, educationLevel,
    safeString(intake.name, 80) || null, safeString(body.experience, 2000) || null, county, town,
    street || postalCode || province ? [street,postalCode,province].filter(Boolean).join(', ') : null, subCounty, ward, location, subLocation, emergencyContactName, emergencyContactPhone,
    safeString(body.emergencyContactRelationship, 80) || null, safeString(body.supportNeeds, 2000) || null,
  ).run();
  const savedDetails = { ...body };
  delete savedDetails.verificationToken;
  await env.DB.batch([
    env.DB.prepare('UPDATE enrollments SET application_details_json = ?, application_verified_at = ? WHERE id = ?')
      .bind(JSON.stringify(savedDetails), new Date().toISOString(), id),
    env.DB.prepare("UPDATE enrollment_application_otps SET consumed_at = datetime('now') WHERE id = ? AND consumed_at IS NULL")
      .bind(verification.id)
  ]);
  const installmentLines = String(rules.installmentPlans || '').split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(parts => parts.length >= 3 && (parts[0] === course.id || parts[0].toLowerCase() === String(course.title).toLowerCase()));
  const installments = installmentLines.map(parts => ({ label: parts[1], amount: Number(parts[2]), dueDate: parts[3] || '' }));
  return json({ id, reference: displayRef, status: 'awaiting_payment', paymentRequired: true, amountDueNow, installments, course: { id: course.id, title: course.title, amount: course.price } }, 201);
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('Admissions service is not configured.', 503);
  const user = await getSession(request, env);
  if (!user) return error('Sign in required.', 401);
  let query;
  if (['admin', 'admissions', 'principal', 'finance'].includes(user.role)) {
    query = env.DB.prepare(`
      SELECT e.id, e.display_ref AS reference, e.admission_number, e.course_id, c.title AS course_title,
        e.full_name, e.email, e.phone, e.application_details_json, p.profile_photo_url, e.status, e.payment_status,
        e.special_enrollment, e.payment_exception, e.payment_due_date, e.admissions_decision_reason, e.created_at,
        CASE WHEN EXISTS(SELECT 1 FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
          THEN (SELECT COALESCE(SUM(sf.amount),0) FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
          ELSE c.price END AS course_fee,
        COALESCE((SELECT SUM(pay.amount) FROM payments pay WHERE pay.purpose='enrollment' AND pay.reference_id=e.id AND pay.status='paid'),0) AS amount_paid,
        MAX(0,
          (CASE WHEN EXISTS(SELECT 1 FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
            THEN (SELECT COALESCE(SUM(sf.amount),0) FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
            ELSE c.price END) -
          COALESCE((SELECT SUM(pay.amount) FROM payments pay WHERE pay.purpose='enrollment' AND pay.reference_id=e.id AND pay.status='paid'),0)
        ) AS fee_balance,
        (SELECT pay.internal_receipt_number FROM payments pay WHERE pay.purpose='enrollment' AND pay.reference_id=e.id AND pay.status='paid' AND pay.internal_receipt_number IS NOT NULL ORDER BY pay.updated_at DESC LIMIT 1) AS latest_receipt,
        (SELECT pay.receipt_number FROM payments pay WHERE pay.purpose='enrollment' AND pay.reference_id=e.id AND pay.status='paid' AND pay.receipt_number IS NOT NULL ORDER BY pay.updated_at DESC LIMIT 1) AS latest_mpesa_receipt
      FROM enrollments e JOIN courses c ON c.id = e.course_id
      LEFT JOIN users u ON lower(u.email)=lower(e.email)
      LEFT JOIN user_profiles p ON p.user_id=u.id
      ORDER BY e.created_at DESC LIMIT 200
    `);
  } else if (user.role === 'student') {
    query = env.DB.prepare(`
      SELECT e.id, e.display_ref AS reference, e.admission_number, e.course_id, c.title AS course_title,
        CASE WHEN EXISTS(SELECT 1 FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
          THEN (SELECT COALESCE(SUM(sf.amount),0) FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id)
          ELSE c.price END AS course_fee,
        e.full_name, e.email, e.phone, e.date_of_birth, e.gender, e.nationality, e.study_mode,
        e.education_level, e.preferred_intake, e.county, e.town, e.address, e.status,
        e.payment_status, e.payment_due_date, e.created_at,
        COALESCE(NULLIF((SELECT SUM(sf.amount) FROM enrollment_fee_items sf WHERE sf.enrollment_id=e.id AND lower(sf.item_name)='admission fee' AND sf.due_stage='enrollment'),0),
          (SELECT SUM(cf.amount) FROM course_fee_items cf WHERE cf.course_id=e.course_id AND lower(cf.item_name)='admission fee' AND cf.active=1 AND cf.due_stage='enrollment' AND cf.required=1),0) AS admission_fee,
        COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.purpose = 'enrollment' AND p.reference_id = e.id AND p.status = 'paid'), 0) AS amount_paid,
        (SELECT p.internal_receipt_number FROM payments p WHERE p.purpose = 'enrollment' AND p.reference_id = e.id
          AND p.status = 'paid' AND p.internal_receipt_number IS NOT NULL ORDER BY p.updated_at DESC LIMIT 1) AS latest_receipt,
        (SELECT p.receipt_number FROM payments p WHERE p.purpose = 'enrollment' AND p.reference_id = e.id
          AND p.status = 'paid' AND p.receipt_number IS NOT NULL ORDER BY p.updated_at DESC LIMIT 1) AS latest_mpesa_receipt,
        (SELECT p.id FROM payments p WHERE p.purpose = 'enrollment' AND p.reference_id = e.id
          AND p.status = 'paid' ORDER BY p.updated_at DESC LIMIT 1) AS latest_payment_id
      FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.email = ? COLLATE NOCASE ORDER BY e.created_at DESC
    `).bind(user.email);
  } else {
    return error('Tutor access must be assigned to specific classes before student records are visible.', 403);
  }
  const result = await query.all();
  const enrollments = result.results ?? [];
  const enrollmentIds = enrollments.map(item => item.id);
  const byEnrollment = new Map();
  if (enrollmentIds.length) {
    const rows = await env.DB.prepare(`SELECT enrollment_id,item_name,amount,due_stage FROM enrollment_fee_items WHERE enrollment_id IN (${enrollmentIds.map(() => '?').join(',')}) ORDER BY created_at,item_name`).bind(...enrollmentIds).all();
    for (const item of rows.results ?? []) {
      const list = byEnrollment.get(item.enrollment_id) || [];
      list.push({ item_name:item.item_name, amount:Number(item.amount), due_stage:item.due_stage });
      byEnrollment.set(item.enrollment_id,list);
    }
  }
  const missingSnapshots = enrollments.filter(item => !byEnrollment.has(item.id));
  const fallbackByCourse = new Map();
  if (missingSnapshots.length) {
    const missingCourseIds = [...new Set(missingSnapshots.map(item => item.course_id))];
    const rows = await env.DB.prepare(`SELECT course_id,item_name,amount,due_stage FROM course_fee_items WHERE course_id IN (${missingCourseIds.map(() => '?').join(',')}) AND active=1 ORDER BY sort_order,item_name`).bind(...missingCourseIds).all();
    for (const item of rows.results ?? []) {
      const list = fallbackByCourse.get(item.course_id) || [];
      list.push({ item_name:item.item_name, amount:Number(item.amount), due_stage:item.due_stage });
      fallbackByCourse.set(item.course_id,list);
    }
  }
  return json({ enrollments: enrollments.map(item => ({...item,fee_items:byEnrollment.get(item.id)||fallbackByCourse.get(item.course_id)||[]})) });
}