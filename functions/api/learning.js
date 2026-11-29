import { getSession, requireRole } from '../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../_shared/http.js';
import { syncModuleResult } from '../_shared/module-marks.js';

const learnerRoles = ['student'];
const staffRoles = ['admin', 'tutor', 'principal'];
const fullCourseRoles = ['admin', 'principal'];

async function generateModuleCode(db,courseId,courseTitle){
  // Module codes are globally unique, not merely unique inside one course.
  const rows=(await db.prepare('SELECT course_id,module_code,sort_order FROM course_modules').all()).results||[];
  const courseRows=rows.filter(row=>String(row.course_id||'')===String(courseId));
  const prefix=String(courseTitle||'NAV').trim().split(/\s+/).filter(Boolean).map(word=>word[0]).join('').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)||'MOD';
  let max=courseRows.reduce((n,row)=>Math.max(n,Number(String(row.module_code||'').replace(/\D/g,''))||0,Number(row.sort_order)||0),0);
  const used=new Set(rows.map(row=>String(row.module_code||'').trim().toUpperCase()).filter(Boolean));
  let candidate='';
  do{max++;candidate=prefix+String(max).padStart(3,'0');}while(used.has(candidate));
  return candidate;
}
async function ensureModuleTutorAssignments(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS module_tutor_assignments (id TEXT PRIMARY KEY,module_id TEXT NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,tutor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(module_id,tutor_user_id))`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_module_tutor_assignments_tutor ON module_tutor_assignments(tutor_user_id,module_id)').run();
  await db.prepare('INSERT OR IGNORE INTO module_tutor_assignments(id,module_id,tutor_user_id,assigned_by) SELECT lower(hex(randomblob(16))),m.id,a.tutor_user_id,a.assigned_by FROM course_modules m JOIN course_tutor_assignments a ON a.course_id=m.course_id').run();
}

async function hasCourseAccess(db, user, courseId) {
  if (fullCourseRoles.includes(user.role)) return true;
  if (user.role === 'tutor') {
    const assigned = await db.prepare('SELECT id FROM course_tutor_assignments WHERE course_id = ? AND tutor_user_id = ?').bind(courseId, user.id).first();
    if (assigned) return true;
    const moduleAssigned = await db.prepare('SELECT a.id FROM module_tutor_assignments a JOIN course_modules m ON m.id=a.module_id WHERE m.course_id=? AND a.tutor_user_id=? LIMIT 1').bind(courseId,user.id).first();
    return Boolean(moduleAssigned);
  }
  if (!learnerRoles.includes(user.role)) return false;
  const enrollment = await db.prepare(
    "SELECT e.id FROM enrollments e JOIN users u ON lower(u.email)=lower(e.email) LEFT JOIN user_profiles p ON p.user_id=u.id WHERE e.course_id = ? AND e.email = ? COLLATE NOCASE AND e.status = 'accepted' AND u.status='active' AND COALESCE(p.student_status,'active')='active' AND COALESCE(p.lifecycle_status,'active') NOT IN ('completed','graduated','dismissed','deferred','suspended') AND NOT EXISTS (SELECT 1 FROM student_graduation_records gr WHERE gr.user_id=u.id AND gr.course_id=e.course_id AND gr.status IN ('eligible','completed','graduated')) LIMIT 1"
  ).bind(courseId, user.email).first();
  return Boolean(enrollment);
}

async function hasModuleAccess(db,user,moduleId,courseId){
  if(fullCourseRoles.includes(user.role))return true;
  if(user.role==='tutor'){
    const assigned=await db.prepare('SELECT id FROM module_tutor_assignments WHERE module_id=? AND tutor_user_id=?').bind(moduleId,user.id).first();
    if(assigned)return true;
    return false;
  }
  return hasCourseAccess(db,user,courseId);
}

async function getPublishedMarksPolicy(db){
 const row=await db.prepare("SELECT value FROM system_state WHERE key='admin-configuration'").first();let config={};try{config=JSON.parse(row?.value||'{}')}catch{}
 const grading=config.grading||{},maximum=Number(grading.publishedMaximum)||100;
 const bands=String(grading.gradeScale||'').split(/\r?\n/).map(line=>line.split('|').map(part=>part.trim())).filter(p=>p[0]&&p[2]!==''&&p[3]!==''&&p[2]!=='—'&&p[3]!=='—'&&Number.isFinite(Number(p[2]))&&Number.isFinite(Number(p[3]))).map(p=>({grade:p[0],min:Number(p[2]),max:Number(p[3])}));
 return {maximum,bands:bands.length?bands:[{grade:'A',min:80,max:100},{grade:'B+',min:70,max:79},{grade:'B',min:60,max:69},{grade:'C',min:50,max:59},{grade:'D',min:40,max:49},{grade:'F',min:0,max:39}]};
}
async function writeAudit(db, userId, action, entityType, entityId) {
  await db.prepare('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)')
    .bind(uuid(), userId, action, entityType, entityId).run();
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('Learning database is not configured.', 503);
  const user = await getSession(request, env);
  if (!user) return error('Sign in required.', 401);
  if (user.mustChangePassword) return error('Change your temporary password before using this portal.', 403);
  try { await ensureModuleTutorAssignments(env.DB); } catch(cause) { console.error('Optional module tutor setup unavailable:',String(cause?.message||cause)); }
  if (![...learnerRoles, ...staffRoles].includes(user.role)) return error('This account cannot access the learning workspace.', 403);

  let courses;
  if (user.role === 'student') {
    courses = await env.DB.prepare(`
      SELECT DISTINCT c.id, c.title, c.description, c.duration, c.image_url AS image, c.category, c.level, c.course_code
      FROM courses c JOIN enrollments e ON e.course_id = c.id
      WHERE c.status = 'active' AND e.email = ? COLLATE NOCASE AND e.status = 'accepted' AND EXISTS (SELECT 1 FROM users u WHERE lower(u.email)=lower(e.email) AND u.status='active') AND NOT EXISTS (SELECT 1 FROM student_graduation_records gr JOIN users u ON u.id=gr.user_id WHERE u.email=e.email COLLATE NOCASE AND gr.course_id=e.course_id AND gr.status IN ('eligible','completed','graduated'))
      ORDER BY c.title
    `).bind(user.email).all();
  } else if (user.role === 'tutor') {
    courses = await env.DB.prepare("SELECT DISTINCT c.id, c.title, c.description, c.duration, c.image_url AS image, c.category, c.level, c.course_code FROM courses c JOIN course_modules m ON m.course_id=c.id JOIN module_tutor_assignments a ON a.module_id=m.id WHERE c.status='active' AND a.tutor_user_id=? ORDER BY c.title").bind(user.id).all();
  } else {
    courses = await env.DB.prepare("SELECT id, title, description, duration, image_url AS image, category, level, course_code FROM courses WHERE (? IN ('admin','principal') OR status = 'active') ORDER BY title").bind(user.role).all();
  }
  const courseRows = courses.results ?? [];
  let marksPolicy={maximum:100,bands:[{grade:'A',min:80,max:100},{grade:'B+',min:70,max:79},{grade:'B',min:60,max:69},{grade:'C',min:50,max:59},{grade:'D',min:40,max:49},{grade:'F',min:0,max:39}]};try{marksPolicy=await getPublishedMarksPolicy(env.DB);}catch(cause){console.error('Optional marks policy unavailable:',String(cause?.message||cause));}
  const courseIds = courseRows.map((course) => course.id);
  if (!courseIds.length) return json({ courses: [], role: user.role, message: user.role === 'student' ? 'No accepted course enrolments are linked to this account yet.' : 'No active courses are available.' });

  let modules=[];
  try {
    const moduleRows=await env.DB.prepare(`
      SELECT m.id,m.course_id,m.title,m.module_code,m.description,m.sort_order,m.status
      FROM course_modules m
      WHERE m.course_id IN (${courseIds.map(() => '?').join(',')}) ${user.role === 'student' ? "AND m.status = 'published'" : user.role === 'tutor' ? "AND m.status = 'published' AND EXISTS (SELECT 1 FROM module_tutor_assignments a WHERE a.module_id=m.id AND a.tutor_user_id=?)" : ""}
      ORDER BY m.course_id,m.sort_order,m.created_at
    `).bind(...(user.role==='tutor'?[...courseIds,user.id]:courseIds)).all();
    modules=moduleRows.results||[];
  } catch(cause) {
    console.error('Learning module query fallback activated:',String(cause?.message||cause));
    const fallback=await env.DB.prepare(`
      SELECT m.id,m.course_id,m.title,'' AS module_code,m.description,m.sort_order,m.status
      FROM course_modules m WHERE m.course_id IN (${courseIds.map(() => '?').join(',')})
      ${user.role==='student'?"AND m.status='published'":user.role==='tutor'?"AND m.status='published' AND EXISTS (SELECT 1 FROM module_tutor_assignments a WHERE a.module_id=m.id AND a.tutor_user_id=?)":""}
      ORDER BY m.course_id,m.sort_order,m.created_at
    `).bind(...(user.role==='tutor'?[...courseIds,user.id]:courseIds)).all();
    modules=fallback.results||[];
  }
  const moduleIds = modules.map((module) => module.id);
  let lessons=[];
  if(moduleIds.length){
    try{
      const result=await env.DB.prepare(`
        SELECT l.id,l.module_id,l.title,l.content,l.video_url,l.resource_url,l.sort_order,l.estimated_minutes,l.status
        FROM course_lessons l
        WHERE l.module_id IN (${moduleIds.map(() => '?').join(',')}) ${['student','tutor'].includes(user.role)?"AND l.status='published'":"AND l.status!='archived'"}
        ORDER BY l.module_id,l.sort_order,l.created_at
      `).bind(...moduleIds).all();
      lessons=result.results||[];
    }catch(cause){console.error('Optional lesson data unavailable; modules remain visible:',String(cause?.message||cause));}
  }
  let assignments=[];
  try{
    const assignmentsResult=await env.DB.prepare(`
      SELECT a.id,a.course_id,a.module_id,m.title AS module_title,m.module_code AS module_code,a.assignment_type,a.marks_category,a.title,a.instructions,a.due_at,a.max_points,a.category_out_of,a.status
      FROM course_assignments a LEFT JOIN course_modules m ON m.id=a.module_id
      WHERE a.course_id IN (${courseIds.map(() => '?').join(',')}) ${user.role==='student'?"AND (a.status!='archived' OR EXISTS (SELECT 1 FROM course_assignment_submissions old_s WHERE old_s.assignment_id=a.id AND old_s.user_id=?))":user.role==='tutor'?"AND a.status!='archived' AND a.module_id IS NOT NULL AND EXISTS (SELECT 1 FROM module_tutor_assignments mt WHERE mt.module_id=a.module_id AND mt.tutor_user_id=?)":"AND a.status!='archived'"}
      ORDER BY a.due_at IS NULL,a.due_at,a.created_at DESC
    `).bind(...(['tutor','student'].includes(user.role)?[...courseIds,user.id]:courseIds)).all();
    assignments=assignmentsResult.results||[];
  }catch(cause){console.error('Optional assignment data unavailable; module catalogue remains available:',String(cause?.message||cause));}

  let progressResult={results:[]};
  if(user.role==='student'){try{progressResult=await env.DB.prepare('SELECT lesson_id,completed,completed_at FROM course_lesson_progress WHERE user_id=?').bind(user.id).all();}catch(cause){console.error('Optional lesson progress unavailable:',String(cause?.message||cause));}}
  const submissionSql = `
    SELECT s.id, s.assignment_id, s.user_id, u.name AS learner_name,
      (SELECT e.admission_number FROM enrollments e WHERE lower(e.email)=lower(u.email) AND e.course_id=a.course_id AND e.status='accepted' ORDER BY e.created_at DESC LIMIT 1) AS admission_number,
      s.response_text, s.attachment_url, s.status, s.points_awarded, s.feedback, s.submitted_at, s.graded_at, s.graded_by, s.approval_status, s.approved_by, s.approved_at, a.max_points, a.category_out_of
    FROM course_assignment_submissions s
    JOIN course_assignments a ON a.id = s.assignment_id
    JOIN users u ON u.id = s.user_id
    WHERE ${user.role === 'student' ? 's.user_id = ? AND ' : ''}a.course_id IN (${courseIds.map(() => '?').join(',')}) ${user.role==='tutor' ? 'AND a.module_id IN (SELECT module_id FROM module_tutor_assignments WHERE tutor_user_id = ?)' : ''}
    ORDER BY s.submitted_at DESC
  `;
  let submissionResult={results:[]};
  try{
    submissionResult=user.role==='student'
      ? await env.DB.prepare(submissionSql).bind(user.id,...courseIds).all()
      : staffRoles.includes(user.role)
        ? await env.DB.prepare(submissionSql).bind(...(user.role==='tutor'?[...courseIds,user.id]:courseIds)).all()
        : {results:[]};
  }catch(cause){console.error('Optional submission data unavailable; learning modules remain available:',String(cause?.message||cause));}

  const progressByLesson = new Map((progressResult.results ?? []).map((item) => [item.lesson_id, item]));
  const submissionsByAssignment = new Map();
  for (const submission of submissionResult.results ?? []) {
    const raw=Number(submission.points_awarded),rawMax=Number(submission.max_points)||100;
    const percentage=submission.points_awarded===null||submission.points_awarded===undefined?null:Math.round(raw/rawMax*10000)/100;
    const grade=percentage===null?null:marksPolicy.bands.find(b=>percentage>=b.min&&percentage<=b.max)?.grade||'—';
    const visibleToStudent=user.role!=='student'||submission.approval_status==='approved';
    const enriched={...submission,status:submission.approval_status==='pending'&&submission.points_awarded!==null?'pending_approval':submission.status,raw_points_awarded:submission.points_awarded,points_awarded:visibleToStudent?submission.points_awarded:null,feedback:visibleToStudent?submission.feedback:null,percentage:visibleToStudent?percentage:null,published_maximum:rawMax,published_points_awarded:visibleToStudent?submission.points_awarded:null,grade:visibleToStudent?grade:null};
    const current = submissionsByAssignment.get(submission.assignment_id) ?? [];
    current.push(enriched);
    submissionsByAssignment.set(submission.assignment_id, current);
  }
  const resultCourses = courseRows.map((course) => ({
    ...course,
    modules: modules.filter((module) => module.course_id === course.id).map((module) => ({
      ...module,
      lessons: lessons.filter((lesson) => lesson.module_id === module.id).map((lesson) => ({
        ...lesson,
        completed: Boolean(progressByLesson.get(lesson.id)?.completed),
        completedAt: progressByLesson.get(lesson.id)?.completed_at ?? null,
      })),
    })),
    assignments: assignments.filter((assignment) => assignment.course_id === course.id).map((assignment) => ({
      ...assignment,
      ...(user.role === 'student'
        ? { submission: submissionsByAssignment.get(assignment.id)?.[0] ?? null }
        : { submissions: submissionsByAssignment.get(assignment.id) ?? [] }),
    })),
  }));
  let tutors=[],moduleTutorAssignments=[];
  if(user.role==='admin'){
    try{tutors=(await env.DB.prepare("SELECT u.id,u.name,u.email FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE COALESCE(p.portal_role,u.role)='tutor' AND u.status='active' ORDER BY u.name").all()).results||[];}catch(cause){console.error('Optional tutor list unavailable:',String(cause?.message||cause));}
    try{moduleTutorAssignments=(await env.DB.prepare('SELECT a.module_id,a.tutor_user_id,u.name AS tutor_name,u.email AS tutor_email FROM module_tutor_assignments a JOIN users u ON u.id=a.tutor_user_id ORDER BY u.name').all()).results||[];}catch(cause){console.error('Optional module tutor allocations unavailable:',String(cause?.message||cause));}
  }
  return json({ courses: resultCourses, role: user.role, tutors, moduleTutorAssignments });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Learning database is not configured.', 503);
  const user = await getSession(request, env);
  if (!user) return error('Sign in required.', 401);
  if (user.mustChangePassword) return error('Change your temporary password before using this portal.', 403);
  try { await ensureModuleTutorAssignments(env.DB); } catch(cause) { console.error('Optional module tutor setup unavailable for learning action:',String(cause?.message||cause)); }
  let body;
  try { body = await readJson(request, 262144); } catch { return error('Invalid request body.'); }
  const requestReference=uuid();
  let action='unknown';
  try {
  action = safeString(body.action, 40) || 'unknown';

  if (['create_module','bulk_create_modules','bulk_create_modules_multi'].includes(action)) {
    const access=await requireRole(request,env,['admin','principal']);
    if(access.response)return access.response;
  }
  if (['update_module','create_lesson','create_assignment','grade_submission','bulk_grade_submissions'].includes(action)) {
    const access = await requireRole(request, env, ['admin','principal','tutor']);
    if (access.response) return access.response;
  }
  if (action === 'approve_assignment_mark') { const access=await requireRole(request,env,['admin','principal']); if(access.response)return access.response; }
  if (action === 'update_assignment') { const access=await requireRole(request,env,['admin','principal','tutor']); if(access.response)return access.response; }
  if (action === 'archive_assignment') { const access=await requireRole(request,env,['admin','principal','tutor']); if(access.response)return access.response; }
  if (action === 'delete_module') { const access=await requireRole(request,env,['admin','principal']); if(access.response)return access.response; }
  if (['assign_tutor','remove_tutor','assign_module_tutor','remove_module_tutor'].includes(action)) {
    const access = await requireRole(request, env, ['admin','principal']);
    if (access.response) return access.response;
  }

  if (action === 'assign_module_tutor' || action === 'remove_module_tutor') {
    const moduleId=safeString(body.moduleId,80), tutorUserId=safeString(body.tutorUserId,80);
    const module=await env.DB.prepare("SELECT id FROM course_modules WHERE id=? AND status!='archived'").bind(moduleId).first();
    const tutor=await env.DB.prepare("SELECT u.id FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' AND COALESCE(p.portal_role,u.role)='tutor'").bind(tutorUserId).first();
    if(!module||!tutor)return error('Choose a valid module and active tutor account.');
    if(action==='assign_module_tutor'){
      await env.DB.prepare('INSERT OR IGNORE INTO module_tutor_assignments(id,module_id,tutor_user_id,assigned_by) VALUES(?,?,?,?)').bind(uuid(),moduleId,tutorUserId,user.id).run();
      await writeAudit(env.DB,user.id,'lms_module_tutor_assigned','course_module',moduleId);
      return json({moduleId,tutorUserId,assigned:true},201);
    }
    await env.DB.prepare('DELETE FROM module_tutor_assignments WHERE module_id=? AND tutor_user_id=?').bind(moduleId,tutorUserId).run();
    await writeAudit(env.DB,user.id,'lms_module_tutor_unassigned','course_module',moduleId);
    return json({moduleId,tutorUserId,assigned:false});
  }

  if (action === 'assign_tutor' || action === 'remove_tutor') {
    const courseId = safeString(body.courseId, 80);
    const tutorUserId = safeString(body.tutorUserId, 80);
    const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status = 'active'").bind(courseId).first();
    const tutor = await env.DB.prepare("SELECT u.id FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE u.id = ? AND u.status = 'active' AND COALESCE(p.portal_role, u.role) = 'tutor'").bind(tutorUserId).first();
    if (!course || !tutor) return error('Choose an active course and a valid tutor account.');
    if (action === 'assign_tutor') {
      await env.DB.prepare('INSERT OR IGNORE INTO course_tutor_assignments (id, course_id, tutor_user_id, assigned_by) VALUES (?, ?, ?, ?)').bind(uuid(), courseId, tutorUserId, user.id).run();
      await writeAudit(env.DB, user.id, 'lms_tutor_assigned', 'course', courseId);
      return json({ courseId, tutorUserId, assigned: true }, 201);
    }
    await env.DB.prepare('DELETE FROM course_tutor_assignments WHERE course_id = ? AND tutor_user_id = ?').bind(courseId, tutorUserId).run();
    await writeAudit(env.DB, user.id, 'lms_tutor_unassigned', 'course', courseId);
    return json({ courseId, tutorUserId, assigned: false });
  }

  if (action === 'bulk_create_modules_multi') {
    const rows=Array.isArray(body.rows)?body.rows:[];
    if(rows.length<1||rows.length>100)return error('Upload between 1 and 100 module rows.');
    const normalized=[];
    const courseCache=new Map(),seen=new Set();
    for(let index=0;index<rows.length;index++){
      const row=rows[index]||{},courseId=safeString(row.courseId,80),title=safeString(row.title,160);
      if(!courseId||title.length<2)return error(`Module row ${index+1} needs a valid course and module title. Nothing was imported.`);
      if(!courseCache.has(courseId)){
        const course=await env.DB.prepare('SELECT id,status,title FROM courses WHERE id=?').bind(courseId).first();
        courseCache.set(courseId,course&&(course.status==='active'||fullCourseRoles.includes(user.role))&&await hasCourseAccess(env.DB,user,courseId)?course:null);
      }
      if(!courseCache.get(courseId))return error(`Module row ${index+1} is assigned to a course that is inactive or not assigned to your account. Nothing was imported.`,403);
      const key=courseId+'|'+title.trim().toLocaleLowerCase();
      if(seen.has(key))continue;
      seen.add(key);
      normalized.push({courseId,courseTitle:courseCache.get(courseId).title,title,description:safeString(row.description,4000),status:row.status==='published'?'published':'draft',sortOrder:Number.isSafeInteger(Number(row.sortOrder))?Math.max(0,Math.min(10000,Number(row.sortOrder))):index+1});
    }
    let imported=0,matched=0;
    try{
      for(const row of normalized){
        const existing=await env.DB.prepare('SELECT id,module_code FROM course_modules WHERE course_id=? AND lower(trim(title))=lower(trim(?)) ORDER BY created_at ASC,id ASC LIMIT 1').bind(row.courseId,row.title).first();
        if(existing){
          await env.DB.prepare('UPDATE course_modules SET description=CASE WHEN ?<>\'\' THEN ? ELSE description END,status=?,sort_order=? WHERE id=?').bind(row.description,row.description,row.status,row.sortOrder,existing.id).run();
          matched++;continue;
        }
        const id=uuid(),moduleCode=await generateModuleCode(env.DB,row.courseId,row.courseTitle);
        await env.DB.prepare('INSERT INTO course_modules(id,course_id,title,module_code,description,sort_order,status,created_by) VALUES(?,?,?,?,?,?,?,?)').bind(id,row.courseId,row.title,moduleCode,row.description,row.sortOrder,row.status,user.id).run();
        await writeAudit(env.DB,user.id,'lms_module_created','course_module',id);imported++;
      }
    }catch(cause){console.error('Navstar multi-course module import failed:',String(cause?.stack||cause));return error('The module CSV could not be saved. Duplicate course/module rows are now matched to existing records; existing academic links were preserved. Retry after refreshing the module catalogue.',500);}
    return json({imported,matched,duplicatesSkipped:rows.length-normalized.length,message:`${imported} new modules created, ${matched} existing modules matched, and ${rows.length-normalized.length} duplicate CSV rows skipped.`},201);
  }

  if (action === 'bulk_create_modules') {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length < 1 || rows.length > 100) return error('Upload between 1 and 100 module rows.');
    const normalized = rows.map((row, index) => ({
      courseId: safeString(row?.courseId || body.courseId, 80),
      title: safeString(row?.title, 160),
      description: safeString(row?.description, 4000),
      status: row?.status === 'published' ? 'published' : 'draft',
      sortOrder: Number.isSafeInteger(Number(row?.sortOrder)) ? Math.max(0, Math.min(10000, Number(row.sortOrder))) : index + 1,
    }));
    const invalid = normalized.findIndex(row => !row.courseId || row.title.length < 2);
    if (invalid >= 0) return error(`Module row ${invalid + 1} needs a valid active course association and a title of at least 2 characters. Nothing was imported.`);
    const courseIds = [...new Set(normalized.map(row => row.courseId))];
    const activeCourses = await env.DB.prepare(`SELECT id FROM courses WHERE (? IN ('admin','principal') OR status='active') AND id IN (${courseIds.map(() => '?').join(',')})`).bind(user.role,...courseIds).all();
    const activeIds = new Set((activeCourses.results || []).map(course => course.id));
    for (const courseId of courseIds) {
      if (!activeIds.has(courseId) || !(await hasCourseAccess(env.DB, user, courseId))) {
        return error('One or more CSV rows refer to a course that is inactive or not assigned to your tutor account. Nothing was imported.', 403);
      }
    }
    const ids = normalized.map(() => uuid());
    const statements = normalized.flatMap((row, index) => [
      env.DB.prepare('INSERT INTO course_modules (id, course_id, title, description, sort_order, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(ids[index], row.courseId, row.title, row.description, row.sortOrder, row.status, user.id),
      env.DB.prepare('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)')
        .bind(uuid(), user.id, 'lms_module_created', 'course_module', ids[index]),
    ]);
    try {
      await env.DB.batch(statements);
    } catch (cause) {
      console.error('Navstar bulk module import failed:', String(cause?.stack || cause));
      return error('The module import could not be saved. Existing modules were not changed. Check the CSV and try again.', 500);
    }
    return json({ imported: ids.length, ids, courses: courseIds.length, message: `${ids.length} modules saved across ${courseIds.length} course(s).` }, 201);
  }

  if (action === 'update_module') {
    const moduleId=safeString(body.moduleId,80), title=safeString(body.title,160), description=safeString(body.description,4000), status=['draft','published','archived'].includes(body.status)?body.status:'draft';
    const module=await env.DB.prepare('SELECT id,course_id FROM course_modules WHERE id=?').bind(moduleId).first();
    if(!module||!(await hasModuleAccess(env.DB,user,moduleId,module.course_id))||title.length<2)return error('Choose a module assigned to your account and enter a valid title.');
    if(user.role==='tutor'&&!(await hasModuleAccess(env.DB,user,moduleId,module.course_id)))return error('You can edit only modules assigned to your tutor account.',403);
    await env.DB.prepare('UPDATE course_modules SET title=?,description=?,status=? WHERE id=?').bind(title,description,status,moduleId).run();
    await writeAudit(env.DB,user.id,'lms_module_updated','course_module',moduleId);
    return json({moduleId,saved:true});
  }

  if (action === 'create_module') {
    const courseId = safeString(body.courseId, 80);
    const title = safeString(body.title, 160);
    const description = safeString(body.description, 4000);
    const course = await env.DB.prepare('SELECT id,title,status FROM courses WHERE id = ?').bind(courseId).first();
    if (!course || (course.status !== 'active' && !fullCourseRoles.includes(user.role)) || !(await hasCourseAccess(env.DB,user,courseId)) || title.length < 2) return error('Choose a course available to your account and enter a module title. Administrators may prepare modules before publishing a course.');
    const status = body.status === 'published' ? 'published' : 'draft';
    const id = uuid();
    const order = Number.isSafeInteger(Number(body.sortOrder)) ? Math.max(1, Math.min(10000, Number(body.sortOrder))) : 1;
    const existing=await env.DB.prepare('SELECT id,module_code,status FROM course_modules WHERE course_id=? AND lower(trim(title))=lower(trim(?)) ORDER BY created_at ASC,id ASC LIMIT 1').bind(courseId,title).first();
    if(existing){
      const moduleCode=String(existing.module_code||'');
      const requestedCode=safeString(body.moduleCode,24).toUpperCase();
      if(requestedCode&&requestedCode!==moduleCode){
        const codeOwner=await env.DB.prepare('SELECT id FROM course_modules WHERE upper(module_code)=? AND id!=?').bind(requestedCode,existing.id).first();
        if(codeOwner)return error('That module code is already assigned to another module. Use a different code.',409);
      }
      await env.DB.prepare('UPDATE course_modules SET description=CASE WHEN ?<>\'\' THEN ? ELSE description END,status=?,module_code=CASE WHEN ?<>\'\' THEN ? ELSE module_code END WHERE id=?')
        .bind(description,description,status,requestedCode,requestedCode,existing.id).run();
      await writeAudit(env.DB,user.id,'lms_module_reused_existing','course_module',existing.id);
      return json({id:existing.id,moduleCode:requestedCode||moduleCode,status,alreadyExists:true,saved:true});
    }
    const requestedCode=safeString(body.moduleCode,24).toUpperCase();
    const moduleCode=requestedCode||await generateModuleCode(env.DB,courseId,course.title);
    const codeOwner=await env.DB.prepare('SELECT id FROM course_modules WHERE upper(module_code)=?').bind(moduleCode).first();
    if(codeOwner)return error('That module code is already assigned to another module. Refresh the module list or choose another code.',409);
    await env.DB.prepare('INSERT INTO course_modules (id, course_id, title, module_code, description, sort_order, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, courseId, title, moduleCode, description, order, status, user.id).run();
    await writeAudit(env.DB, user.id, 'lms_module_created', 'course_module', id);
    return json({ id, moduleCode, status }, 201);
  }

  if (action === 'create_lesson') {
    const moduleId = safeString(body.moduleId, 80);
    const title = safeString(body.title, 160);
    const content = safeString(body.content, 12000);
    const videoUrl = safeString(body.videoUrl, 500);
    const resourceUrl = safeString(body.resourceUrl, 500);
    const module = await env.DB.prepare("SELECT id,course_id FROM course_modules WHERE id = ? AND status != 'archived'").bind(moduleId).first();
    if (!module || !(await hasModuleAccess(env.DB,user,moduleId,module.course_id)) || title.length < 2) return error('Choose a module assigned to your account and enter a lesson title.');
    for (const value of [videoUrl, resourceUrl]) if (value && !/^https:\/\//i.test(value) && !/^\/api\/(?:download|media)\/[a-zA-Z0-9-]+$/.test(value)) return error('Lesson resources must use HTTPS or a saved Navstar document link.');
    const status = body.status === 'published' ? 'published' : 'draft';
    const minutes = Number.isSafeInteger(Number(body.estimatedMinutes)) ? Math.max(1, Math.min(1440, Number(body.estimatedMinutes))) : 15;
    const id = uuid();
    await env.DB.prepare('INSERT INTO course_lessons (id, module_id, title, content, video_url, resource_url, sort_order, estimated_minutes, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, moduleId, title, content, videoUrl || null, resourceUrl || null, Math.max(0, Number(body.sortOrder) || 0), minutes, status, user.id).run();
    await writeAudit(env.DB, user.id, 'lms_lesson_created', 'course_lesson', id);
    return json({ id, status }, 201);
  }

  if (action === 'create_assignment') {
    const courseId = safeString(body.courseId, 80);
    const moduleId = safeString(body.moduleId, 80) || null;
    const title = safeString(body.title, 160);
    const instructions = safeString(body.instructions, 6000);
    const dueAt = safeString(body.dueAt, 40) || null;
    const maxPoints = Number(body.maxPoints);
    const course = await env.DB.prepare("SELECT id,course_code FROM courses WHERE id = ? AND status = 'active'").bind(courseId).first();
    if (!course || !(await hasCourseAccess(env.DB,user,courseId)) || !Number.isSafeInteger(maxPoints) || maxPoints < 1 || maxPoints > 10000) return error('Select a valid course and enter a maximum score.');
    if(!moduleId)return error('Select a module. Assignments must belong to a course module.');
    if(user.role==='tutor'&&!(await hasModuleAccess(env.DB,user,moduleId,courseId)))return error('Tutors must attach assignments to a module allocated to them.',403);
    const module = await env.DB.prepare('SELECT id,title,module_code FROM course_modules WHERE id = ? AND course_id = ?').bind(moduleId, courseId).first();
    if (!module || !(await hasModuleAccess(env.DB,user,moduleId,courseId))) return error('The selected module does not belong to this course or is not allocated to your account.');
    const sequenceRow=await env.DB.prepare('SELECT COUNT(*) AS total FROM course_assignments WHERE module_id=?').bind(moduleId).first();
    const sequence=Number(sequenceRow?.total||0)+1;
    const generatedTitle=[String(course.course_code||'COURSE').trim().toUpperCase(),String(module.title||'Module').trim(),'Assignment '+String(sequence).padStart(2,'0')].filter(Boolean).join(' · ');
    if (dueAt && Number.isNaN(Date.parse(dueAt))) return error('Enter a valid assignment deadline.');
    const status = body.status === 'published' ? 'published' : 'draft';
    const assignmentType = body.assignmentType === 'project' ? 'project' : 'assignment';
    const marksCategory = 'CAT';
    const categoryOutOf=Number(body.categoryOutOf??20);if(!Number.isFinite(categoryOutOf)||categoryOutOf<=0||categoryOutOf>10000)return error('Enter a valid category maximum greater than zero.');
    const id = uuid();
    await env.DB.prepare('INSERT INTO course_assignments (id, course_id, module_id, assignment_type, marks_category, title, instructions, due_at, max_points, category_out_of, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, courseId, moduleId, assignmentType, marksCategory, generatedTitle, instructions, dueAt, maxPoints, categoryOutOf, status, user.id).run();
    await writeAudit(env.DB, user.id, assignmentType === 'project' ? 'lms_project_created' : 'lms_assignment_created', 'course_assignment', id);
    return json({ id, status, title: generatedTitle }, 201);
  }

  if (action === 'update_assignment') {
    const assignmentId=safeString(body.assignmentId,80);
    const instructions=safeString(body.instructions,6000);
    const dueAt=safeString(body.dueAt,40)||null;
    const maxPoints=Number(body.maxPoints);
    const categoryOutOf=Number(body.categoryOutOf??20);
    const marksCategory='CAT';
    const status=['draft','published','archived'].includes(body.status)?body.status:'draft';
    const existing=await env.DB.prepare('SELECT id,course_id,module_id,title FROM course_assignments WHERE id=?').bind(assignmentId).first();
    if(!existing||!Number.isSafeInteger(maxPoints)||maxPoints<1||maxPoints>10000||!Number.isFinite(categoryOutOf)||categoryOutOf<=0||categoryOutOf>10000)return error('Enter valid assignment details and score limits.');
    const courseId=safeString(body.courseId,80),moduleId=safeString(body.moduleId,80)||null;
    const course=await env.DB.prepare('SELECT id,course_code FROM courses WHERE id=?').bind(courseId).first();
    if(!course)return error('Choose a valid course for this assignment.');
    if(!moduleId)return error('Select a module. Assignments must belong to a course module.');
    const selectedModule=await env.DB.prepare('SELECT id,title FROM course_modules WHERE id=? AND course_id=?').bind(moduleId,courseId).first();
    if(!selectedModule)return error('The selected module does not belong to the selected course.');
    if(user.role==='tutor'&&(!existing.module_id||!(await hasModuleAccess(env.DB,user,existing.module_id,existing.course_id))||!moduleId||!(await hasModuleAccess(env.DB,user,moduleId,courseId))))return error('Tutors can edit assignments only within modules allocated to them.',403);
    if(dueAt&&Number.isNaN(Date.parse(dueAt)))return error('Enter a valid assignment deadline.');
    const oldSequence=Number((String(existing.title||'').match(/Assignment\s+(\d+)$/i)||[])[1]||0);
    const sequenceRow=await env.DB.prepare('SELECT COUNT(*) AS total FROM course_assignments WHERE module_id=? AND id<>?').bind(moduleId,assignmentId).first();
    const sequence=oldSequence>0?oldSequence:Number(sequenceRow?.total||0)+1;
    const generatedTitle=[String(course.course_code||'COURSE').trim().toUpperCase(),String(selectedModule.title||'Module').trim(),'Assignment '+String(sequence).padStart(2,'0')].join(' · ');
    await env.DB.prepare(`UPDATE course_assignments SET course_id=?,module_id=?,title=?,instructions=?,due_at=?,max_points=?,category_out_of=?,marks_category=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .bind(courseId,moduleId,generatedTitle,instructions,dueAt,maxPoints,categoryOutOf,marksCategory,status,assignmentId).run();
    await writeAudit(env.DB,user.id,'lms_assignment_updated','course_assignment',assignmentId);
    return json({id:assignmentId,status,saved:true,title:generatedTitle});
  }

  if (action === 'archive_assignment') {
    const assignmentId=safeString(body.assignmentId,80);
    const assignment=await env.DB.prepare('SELECT id,course_id,module_id FROM course_assignments WHERE id=?').bind(assignmentId).first();
    if(!assignment||!(await hasCourseAccess(env.DB,user,assignment.course_id)))return error('Assignment not found or course access denied.',404);
    if(user.role==='tutor'&&(!assignment.module_id||!(await hasModuleAccess(env.DB,user,assignment.module_id,assignment.course_id))))return error('Tutors can archive assignments only in modules allocated to them.',403);
    await env.DB.prepare("UPDATE course_assignments SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(assignmentId).run();
    await writeAudit(env.DB,user.id,'lms_assignment_archived','course_assignment',assignmentId);
    return json({id:assignmentId,status:'archived',archived:true,message:'Assignment archived. Existing learner submissions and marks have been preserved.'});
  }

  if (action === 'mark_lesson') {
    if (user.role !== 'student') return error('Only learner accounts can update lesson progress.', 403);
    const lessonId = safeString(body.lessonId, 80);
    const completed = body.completed === true;
    const lesson = await env.DB.prepare(`
      SELECT l.id, m.course_id
      FROM course_lessons l JOIN course_modules m ON m.id = l.module_id
      WHERE l.id = ? AND l.status = 'published' AND m.status = 'published'
    `).bind(lessonId).first();
    if (!lesson || !(await hasCourseAccess(env.DB, user, lesson.course_id))) return error('This lesson is not available to your account.', 403);
    await env.DB.prepare(`
      INSERT INTO course_lesson_progress (id, lesson_id, user_id, completed, completed_at, updated_at)
      VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END, CURRENT_TIMESTAMP)
      ON CONFLICT(lesson_id,user_id) DO UPDATE SET
        completed = excluded.completed,
        completed_at = excluded.completed_at,
        updated_at = CURRENT_TIMESTAMP
    `).bind(uuid(), lessonId, user.id, completed ? 1 : 0, completed ? 1 : 0).run();
    return json({ lessonId, completed });
  }

  if (action === 'submit_assignment') {
    if (user.role !== 'student') return error('Only learner accounts can submit assignments.', 403);
    const assignmentId = safeString(body.assignmentId, 80);
    const responseText = safeString(body.responseText, 12000);
    const attachmentUrl = safeString(body.attachmentUrl, 500);
    if (!responseText && !attachmentUrl) return error('Write your answer or provide a resource link before submitting.');
    if (attachmentUrl && !/^https:\/\//i.test(attachmentUrl)) return error('Attachment links must use HTTPS.');
    const assignment = await env.DB.prepare("SELECT id, course_id, module_id FROM course_assignments WHERE id = ? AND status = 'published'").bind(assignmentId).first();
    if (!assignment || !(await hasCourseAccess(env.DB, user, assignment.course_id))) return error('This assignment is not available to your account.', 403);
    const existingSubmission=await env.DB.prepare('SELECT status,points_awarded,approval_status FROM course_assignment_submissions WHERE assignment_id=? AND user_id=?').bind(assignmentId,user.id).first();
    if(existingSubmission?.status==='graded'&&existingSubmission.points_awarded!==null&&existingSubmission.points_awarded!==undefined)return error(existingSubmission.approval_status==='approved'?'This assignment has already been marked. Your saved score and tutor feedback are available below; resubmission is closed.':'This assignment has already been marked and is awaiting administrator approval. You cannot resubmit while the mark is under review.',409);
    await env.DB.prepare(`
      INSERT INTO course_assignment_submissions (id, assignment_id, user_id, response_text, attachment_url, status, approval_status, submitted_at)
      VALUES (?, ?, ?, ?, ?, 'submitted', 'pending', CURRENT_TIMESTAMP)
      ON CONFLICT(assignment_id,user_id) DO UPDATE SET
        response_text = excluded.response_text,
        attachment_url = excluded.attachment_url,
        status = 'submitted',
        points_awarded = NULL,
        feedback = NULL,
        graded_by = NULL,
        graded_at = NULL,
        approval_status = 'pending', approved_by = NULL, approved_at = NULL,
        submitted_at = CURRENT_TIMESTAMP
    `).bind(uuid(), assignmentId, user.id, responseText, attachmentUrl || null).run();
    if(assignment.module_id)await syncModuleResult(env.DB,user.id,assignment.module_id,user.id);
    return json({ assignmentId, status: 'submitted' }, 201);
  }

  if (action === 'bulk_grade_submissions') {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length < 1 || rows.length > 100) return error('Upload between 1 and 100 marks rows.');
    const prepared = [];
    for (let index = 0; index < rows.length; index += 1) {
      const submissionId = safeString(rows[index]?.submissionId, 80);
      const points = Number(rows[index]?.pointsAwarded);
      const feedback = safeString(rows[index]?.feedback, 4000);
      const submission = await env.DB.prepare(`
        SELECT s.id,s.user_id,s.approval_status,a.max_points,a.course_id,a.module_id
        FROM course_assignment_submissions s JOIN course_assignments a ON a.id=s.assignment_id JOIN users u ON u.id=s.user_id LEFT JOIN user_profiles p ON p.user_id=u.id WHERE s.id=? AND u.status='active' AND COALESCE(p.student_status,'active')='active' AND COALESCE(p.lifecycle_status,'active') NOT IN ('completed','graduated','dismissed','deferred','suspended') AND NOT EXISTS (SELECT 1 FROM student_graduation_records gr WHERE gr.user_id=u.id AND gr.course_id=a.course_id AND gr.status IN ('eligible','completed','graduated'))
      `).bind(submissionId).first();
      if (!submission || !(await hasCourseAccess(env.DB,user,submission.course_id)) || (user.role==='tutor'&&(!submission.module_id||!(await hasModuleAccess(env.DB,user,submission.module_id,submission.course_id))||submission.approval_status==='approved')) || !Number.isSafeInteger(points) || points < 0 || points > submission.max_points) {
        return error(`Marks row ${index + 1} has an unknown submission, an approved mark, or a score outside the allowed range. Nothing was imported.`);
      }
      prepared.push({ submissionId, points, feedback });
    }
    const approvalStatus=user.role==='tutor'?'pending':'approved';
    const statements = prepared.flatMap(row => [
      env.DB.prepare("UPDATE course_assignment_submissions SET status='graded',points_awarded=?,feedback=?,graded_by=?,graded_at=CURRENT_TIMESTAMP,approval_status=?,approved_by=?,approved_at=CASE WHEN ?='approved' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=?")
        .bind(row.points,row.feedback,user.id,approvalStatus,approvalStatus==='approved'?user.id:null,approvalStatus,row.submissionId),
      env.DB.prepare('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)')
        .bind(uuid(), user.id, 'lms_submission_graded', 'course_assignment_submission', row.submissionId),
    ]);
    try { await env.DB.batch(statements); }
    catch (cause) {
      console.error('Navstar bulk marks import failed:', String(cause?.stack || cause));
      return error('The marks import could not be saved. Existing marks were not changed. Check the template and try again.', 500);
    }
    if(approvalStatus==='approved')for(const row of prepared){const link=await env.DB.prepare(`SELECT s.user_id,a.module_id FROM course_assignment_submissions s JOIN course_assignments a ON a.id=s.assignment_id WHERE s.id=?`).bind(row.submissionId).first();if(link?.module_id)await syncModuleResult(env.DB,link.user_id,link.module_id,user.id);}
    return json({ imported: prepared.length, approvalStatus, message: approvalStatus==='approved'?`${prepared.length} marks saved and published successfully.`:`${prepared.length} tutor marks saved for administrator approval.` }, 200);
  }

  if(action==='approve_assignment_mark'){
    const submissionId=safeString(body.submissionId,80);
    const submission=await env.DB.prepare(`SELECT s.id,s.user_id,a.module_id,a.course_id FROM course_assignment_submissions s JOIN course_assignments a ON a.id=s.assignment_id JOIN users u ON u.id=s.user_id LEFT JOIN user_profiles p ON p.user_id=u.id WHERE s.id=? AND s.points_awarded IS NOT NULL AND u.status='active' AND COALESCE(p.student_status,'active')='active' AND COALESCE(p.lifecycle_status,'active') NOT IN ('completed','graduated','dismissed','deferred','suspended') AND NOT EXISTS (SELECT 1 FROM student_graduation_records gr WHERE gr.user_id=u.id AND gr.course_id=a.course_id AND gr.status IN ('eligible','completed','graduated'))`).bind(submissionId).first();
    if(!submission)return error('A tutor-marked assignment submission is required.',404);
    await env.DB.prepare("UPDATE course_assignment_submissions SET status='graded',approval_status='approved',approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE id=?").bind(user.id,submissionId).run();
    await writeAudit(env.DB,user.id,'lms_submission_mark_approved','course_assignment_submission',submissionId);
    if(submission.module_id)await syncModuleResult(env.DB,submission.user_id,submission.module_id,user.id);
    return json({id:submissionId,approvalStatus:'approved',published:true});
  }

  if (action === 'grade_submission') {
    const submissionId = safeString(body.submissionId, 80);
    const points = Number(body.pointsAwarded);
    const feedback = safeString(body.feedback, 4000);
    const submission = await env.DB.prepare(`
      SELECT s.id,s.user_id,s.approval_status,a.max_points,a.course_id,a.module_id
      FROM course_assignment_submissions s JOIN course_assignments a ON a.id=s.assignment_id JOIN users u ON u.id=s.user_id LEFT JOIN user_profiles p ON p.user_id=u.id WHERE s.id=? AND u.status='active' AND COALESCE(p.student_status,'active')='active' AND COALESCE(p.lifecycle_status,'active') NOT IN ('completed','graduated','dismissed','deferred','suspended') AND NOT EXISTS (SELECT 1 FROM student_graduation_records gr WHERE gr.user_id=u.id AND gr.course_id=a.course_id AND gr.status IN ('eligible','completed','graduated'))
    `).bind(submissionId).first();
    if (!submission || !(await hasCourseAccess(env.DB,user,submission.course_id)) || (user.role==='tutor'&&(!submission.module_id||!(await hasModuleAccess(env.DB,user,submission.module_id,submission.course_id))||submission.approval_status==='approved')) || !Number.isSafeInteger(points) || points < 0 || points > submission.max_points) return error('Enter a valid score for an assigned module. Tutors cannot overwrite an administrator-approved mark.');
    const approvalStatus=user.role==='tutor'?'pending':'approved';
    await env.DB.prepare("UPDATE course_assignment_submissions SET status='graded',points_awarded=?,feedback=?,graded_by=?,graded_at=CURRENT_TIMESTAMP,approval_status=?,approved_by=?,approved_at=CASE WHEN ?='approved' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=?")
      .bind(points,feedback,user.id,approvalStatus,approvalStatus==='approved'?user.id:null,approvalStatus,submissionId).run();
    await writeAudit(env.DB,user.id,'lms_submission_graded','course_assignment_submission',submissionId);
    if(approvalStatus==='approved'&&submission.module_id)await syncModuleResult(env.DB,(await env.DB.prepare('SELECT user_id FROM course_assignment_submissions WHERE id=?').bind(submissionId).first())?.user_id,submission.module_id,user.id);
    return json({id:submissionId,status:approvalStatus==='approved'?'graded':'pending_approval',approvalStatus,pointsAwarded:points});
  }

if (action === 'delete_module') {
    const failureReference=uuid();
    try {
      const moduleId=safeString(body.moduleId,80);
      if(!moduleId)return error('Select a module to delete.');
      const module=await env.DB.prepare('SELECT id,course_id,title FROM course_modules WHERE id=?').bind(moduleId).first();
      if(!module)return error('The selected module was not found.',404);

      // Discover the actual deployed schema instead of assuming every linked table
      // has a module_id column. This prevents one optional/older table from blocking
      // the whole module workspace or leaving the module half-deleted.
      const catalog=(await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).results||[];
      const tableNames=new Set(catalog.map(row=>String(row.name)));
      const columnCache=new Map();
      const columnsFor=async(table)=>{
        if(!tableNames.has(table))return new Set();
        if(!columnCache.has(table)){
          const info=await env.DB.prepare('PRAGMA table_info("'+table.replace(/"/g,'""')+'")').all();
          columnCache.set(table,new Set((info.results||[]).map(col=>String(col.name))));
        }
        return columnCache.get(table);
      };
      const statements=[];
      const deletedRecords={};
      const moduleOwned=['course_assignments','course_assessments','course_lessons','course_timetable','course_live_classes','student_module_results','student_module_manual_marks','student_module_registrations','module_tutor_assignments','base44_marks_conflicts'];
      for(const table of moduleOwned){
        const cols=await columnsFor(table);
        if(!cols.has('module_id'))continue;
        const row=await env.DB.prepare('SELECT COUNT(*) AS n FROM "'+table+'" WHERE module_id=?').bind(moduleId).first();
        deletedRecords[table]=Number(row?.n||0);
        if(Number(row?.n||0)>0)statements.push(env.DB.prepare('DELETE FROM "'+table+'" WHERE module_id=?').bind(moduleId));
      }

      // Remove dependent rows by their real foreign-key column, including exam
      // questions/attempts, assignment submissions, lesson progress and attendance.
      const childRelations=[
        ['course_assignment_submissions','assignment_id','course_assignments'],
        ['course_assessment_results','assessment_id','course_assessments'],
        ['assessment_component_marks','assessment_id','course_assessments'],
        ['exam_runtime_attempts','assessment_id','course_assessments'],
        ['exam_attempt_questions','assessment_id','course_assessments'],
        ['exam_attempt_answers','assessment_id','course_assessments'],
        ['course_lesson_progress','lesson_id','course_lessons'],
        ['course_attendance','timetable_id','course_timetable']
      ];
      for(const [child,foreignKey,parent] of childRelations){
        const cols=await columnsFor(child),parentCols=await columnsFor(parent);
        if(!cols.has(foreignKey)||!parentCols.has('module_id')||!tableNames.has(parent))continue;
        const row=await env.DB.prepare('SELECT COUNT(*) AS n FROM "'+child+'" WHERE "'+foreignKey+'" IN (SELECT id FROM "'+parent+'" WHERE module_id=?)').bind(moduleId).first();
        deletedRecords[child]=Number(row?.n||0);
        if(Number(row?.n||0)>0)statements.push(env.DB.prepare('DELETE FROM "'+child+'" WHERE "'+foreignKey+'" IN (SELECT id FROM "'+parent+'" WHERE module_id=?)').bind(moduleId));
      }

      // Remove source-to-destination mappings for the deleted module and its linked
      // results, assignments and examinations without touching the source archive.
      if(tableNames.has('base44_student_import_map')){
        const mapCols=await columnsFor('base44_student_import_map');
        if(mapCols.has('entity_name')&&mapCols.has('destination_id')){
          const mapTargets=[
            ['CourseUnit','course_modules'],
            ['StudentResult','student_module_results'],
            ['Assignment','course_assignments'],
            ['Exam','course_assessments'],
            ['MarksConflict','base44_marks_conflicts']
          ];
          for(const [entity,table] of mapTargets){
            const cols=await columnsFor(table);
            if(!cols.has('id'))continue;
            const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM base44_student_import_map WHERE entity_name=? AND destination_id IN (SELECT id FROM \""+table+"\" WHERE "+(cols.has('module_id')?"module_id=?":"id=?")+")").bind(entity,moduleId).first();
            deletedRecords['importMap_'+entity]=Number(count?.n||0);
            if(Number(count?.n||0)>0)statements.push(env.DB.prepare("DELETE FROM base44_student_import_map WHERE entity_name=? AND destination_id IN (SELECT id FROM \""+table+"\" WHERE "+(cols.has('module_id')?"module_id=?":"id=?")+")").bind(entity,moduleId));
          }
        }
      }

      // Parent deletes run after child deletes. FK cascades take care of any additional
      // dependent tables not in the explicit compatibility list above.
      for(const table of ['course_assignments','course_assessments','course_lessons','course_timetable','course_live_classes','student_module_results','student_module_manual_marks','student_module_registrations','module_tutor_assignments','base44_marks_conflicts']){
        const cols=await columnsFor(table);
        if(cols.has('module_id'))statements.push(env.DB.prepare('DELETE FROM "'+table+'" WHERE module_id=?').bind(moduleId));
      }
      statements.push(env.DB.prepare('DELETE FROM course_modules WHERE id=?').bind(moduleId));
      statements.push(env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'lms_module_deleted_with_linked_data','course_module',JSON.stringify({moduleId,title:module.title,deletedRecords})));
      await env.DB.batch(statements);
      const deletedTotal=Object.values(deletedRecords).reduce((sum,value)=>sum+Number(value||0),0);
      return json({moduleId,title:module.title,deleted:true,archived:false,deletedRecords,deletedTotal,message:'The module and all module-linked records were permanently deleted. Student accounts, enrolments, admission numbers and unrelated modules were preserved.'});
    } catch(cause) {
      console.error('Navstar module deletion failed',JSON.stringify({reference:failureReference,message:String(cause?.message||cause),stack:String(cause?.stack||'').slice(0,1800)}));
      return json({error:'Module deletion failed. The database transaction was not completed; existing records were preserved.',reference:failureReference,detail:String(cause?.message||'Database operation failed.').slice(0,300)},500);
    }
  }

  return error('Unknown learning action.');
  } catch(cause) { const detail=String(cause?.message||'Database operation failed.').slice(0,300); console.error('Navstar learning API failed',JSON.stringify({reference:requestReference,action,message:detail,stack:String(cause?.stack||'').slice(0,1800)})); return json({error:'The service could not save this change. Existing records have not been deleted.',reference:requestReference,action,detail},500); }
}