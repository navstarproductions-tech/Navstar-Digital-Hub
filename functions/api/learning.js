import { getSession, requireRole } from '../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../_shared/http.js';
import { syncModuleResult } from '../_shared/module-marks.js';

const learnerRoles = ['student'];
const staffRoles = ['admin', 'tutor', 'principal'];
const fullCourseRoles = ['admin', 'principal'];

async function generateModuleCode(db,courseId,courseTitle){
  const rows=(await db.prepare('SELECT module_code,sort_order FROM course_modules WHERE course_id=?').bind(courseId).all()).results||[];
  const prefix=String(courseTitle||'NAV').trim().split(/\s+/).filter(Boolean).map(word=>word[0]).join('').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)||'MOD';
  let max=rows.reduce((n,row)=>Math.max(n,Number(String(row.module_code||'').replace(/\D/g,''))||0,Number(row.sort_order)||0),0);
  let candidate='';
  do{max++;candidate=prefix+String(max).padStart(3,'0');}while(rows.some(row=>String(row.module_code||'').toUpperCase()===candidate));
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
    "SELECT id FROM enrollments WHERE course_id = ? AND email = ? COLLATE NOCASE AND status = 'accepted' LIMIT 1"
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
  await ensureModuleTutorAssignments(env.DB);
  if (![...learnerRoles, ...staffRoles].includes(user.role)) return error('This account cannot access the learning workspace.', 403);

  let courses;
  if (user.role === 'student') {
    courses = await env.DB.prepare(`
      SELECT DISTINCT c.id, c.title, c.description, c.duration, c.image_url AS image, c.category, c.level, c.course_code
      FROM courses c JOIN enrollments e ON e.course_id = c.id
      WHERE c.status = 'active' AND e.email = ? COLLATE NOCASE AND e.status = 'accepted'
      ORDER BY c.title
    `).bind(user.email).all();
  } else if (user.role === 'tutor') {
    courses = await env.DB.prepare("SELECT DISTINCT c.id, c.title, c.description, c.duration, c.image_url AS image, c.category, c.level, c.course_code FROM courses c JOIN course_modules m ON m.course_id=c.id JOIN module_tutor_assignments a ON a.module_id=m.id WHERE c.status='active' AND a.tutor_user_id=? ORDER BY c.title").bind(user.id).all();
  } else {
    courses = await env.DB.prepare("SELECT id, title, description, duration, image_url AS image, category, level, course_code FROM courses WHERE (? IN ('admin','principal') OR status = 'active') ORDER BY title").bind(user.role).all();
  }
  const courseRows = courses.results ?? [];
  const marksPolicy=await getPublishedMarksPolicy(env.DB);
  const courseIds = courseRows.map((course) => course.id);
  if (!courseIds.length) return json({ courses: [], role: user.role, message: user.role === 'student' ? 'No accepted course enrolments are linked to this account yet.' : 'No active courses are available.' });

  const moduleRows = await env.DB.prepare(`
    SELECT m.id, m.course_id, m.title, m.module_code, m.description, m.sort_order, m.status
    FROM course_modules m
    WHERE m.course_id IN (${courseIds.map(() => '?').join(',')}) ${user.role === 'student' ? "AND m.status = 'published'" : user.role === 'tutor' ? "AND m.status = 'published' AND EXISTS (SELECT 1 FROM module_tutor_assignments a WHERE a.module_id=m.id AND a.tutor_user_id=?)" : "1=1"}
    ORDER BY m.course_id, m.sort_order, m.created_at
  `).bind(...(user.role==='tutor'?[...courseIds,user.id]:courseIds)).all();
  const modules = moduleRows.results ?? [];
  const moduleIds = modules.map((module) => module.id);
  let lessons = [];
  if (moduleIds.length) {
    const result = await env.DB.prepare(`
      SELECT l.id, l.module_id, l.title, l.content, l.video_url, l.resource_url, l.sort_order, l.estimated_minutes, l.status
      FROM course_lessons l
      WHERE l.module_id IN (${moduleIds.map(() => '?').join(',')}) ${['student', 'tutor'].includes(user.role) ? "AND l.status = 'published'" : "AND l.status != 'archived'"}
      ORDER BY l.module_id, l.sort_order, l.created_at
    `).bind(...moduleIds).all();
    lessons = result.results ?? [];
  }
  const assignmentsResult = await env.DB.prepare(`
    SELECT a.id, a.course_id, a.module_id, m.title AS module_title, m.module_code AS module_code, a.assignment_type, a.marks_category, a.title, a.instructions, a.due_at, a.max_points, a.category_out_of, a.status
    FROM course_assignments a LEFT JOIN course_modules m ON m.id=a.module_id
    WHERE a.course_id IN (${courseIds.map(() => '?').join(',')}) ${user.role === 'student' ? "AND (a.status = 'published' OR EXISTS (SELECT 1 FROM course_assignment_submissions old_s WHERE old_s.assignment_id=a.id AND old_s.user_id=?))" : user.role === 'tutor' ? "AND a.status = 'published' AND a.module_id IS NOT NULL AND EXISTS (SELECT 1 FROM module_tutor_assignments mt WHERE mt.module_id=a.module_id AND mt.tutor_user_id=?)" : "AND a.status != 'archived'"}
    ORDER BY a.due_at IS NULL, a.due_at, a.created_at DESC
  `).bind(...(['tutor','student'].includes(user.role)?[...courseIds,user.id]:courseIds)).all();
  const assignments = assignmentsResult.results ?? [];

  const progressResult = user.role === 'student'
    ? await env.DB.prepare('SELECT lesson_id, completed, completed_at FROM course_lesson_progress WHERE user_id = ?').bind(user.id).all()
    : { results: [] };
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
  const submissionResult = user.role === 'student'
    ? await env.DB.prepare(submissionSql).bind(user.id, ...courseIds).all()
    : staffRoles.includes(user.role)
      ? await env.DB.prepare(submissionSql).bind(...(user.role==='tutor'?[...courseIds,user.id]:courseIds)).all()
      : { results: [] };

  const progressByLesson = new Map((progressResult.results ?? []).map((item) => [item.lesson_id, item]));
  const submissionsByAssignment = new Map();
  for (const submission of submissionResult.results ?? []) {
    const raw=Number(submission.points_awarded),rawMax=Number(submission.max_points)||100;
    const percentage=submission.points_awarded===null||submission.points_awarded===undefined?null:Math.round(raw/rawMax*10000)/100;
    const grade=percentage===null?null:marksPolicy.bands.find(b=>percentage>=b.min&&percentage<=b.max)?.grade||'—';
    const visibleToStudent=user.role!=='student'||submission.approval_status==='approved';
    const categoryMaximum=Number(submission.category_out_of)>0?Number(submission.category_out_of):20;
    const categoryPoints=submission.points_awarded===null||submission.points_awarded===undefined?null:Math.round((raw/rawMax*categoryMaximum)*100)/100;
    const enriched={...submission,status:submission.approval_status==='pending'&&submission.points_awarded!==null?'pending_approval':submission.status,raw_points_awarded:submission.points_awarded,points_awarded:user.role==='student'?(visibleToStudent?categoryPoints:null):submission.points_awarded,feedback:visibleToStudent?submission.feedback:null,percentage:visibleToStudent?percentage:null,published_maximum:categoryMaximum,published_points_awarded:visibleToStudent?categoryPoints:null,grade:visibleToStudent?grade:null};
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
  const tutors = user.role === 'admin'
    ? ((await env.DB.prepare("SELECT u.id, u.name, u.email FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE COALESCE(p.portal_role, u.role) = 'tutor' AND u.status = 'active' ORDER BY u.name").all()).results ?? [])
    : [];
  const moduleTutorAssignments = user.role === 'admin' ? ((await env.DB.prepare('SELECT a.module_id,a.tutor_user_id,u.name AS tutor_name,u.email AS tutor_email FROM module_tutor_assignments a JOIN users u ON u.id=a.tutor_user_id ORDER BY u.name').all()).results ?? []) : [];
  return json({ courses: resultCourses, role: user.role, tutors, moduleTutorAssignments });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Learning database is not configured.', 503);
  const user = await getSession(request, env);
  if (!user) return error('Sign in required.', 401);
  if (user.mustChangePassword) return error('Change your temporary password before using this portal.', 403);
  await ensureModuleTutorAssignments(env.DB);
  let body;
  try { body = await readJson(request, 262144); } catch { return error('Invalid request body.'); }
  const requestReference=uuid();
  try {
  const action = safeString(body.action, 40);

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
  if (action === 'delete_module') {
   const failureReference=uuid();
   try {
    const moduleId=safeString(body.moduleId,80);
    if(!moduleId)return error('Select a module to delete.');
    const module=await env.DB.prepare('SELECT id,course_id,title FROM course_modules WHERE id=?').bind(moduleId).first();
    if(!module)return error('The selected module was not found.',404);

    // Count module-owned records before deleting. Child rows (submissions, exam questions,
    // attempts, lesson progress and attendance) are removed by their declared FK cascades.
    const tables=['course_assignments','course_assessments','course_lessons','course_timetable','course_live_classes','student_module_results','student_module_manual_marks','student_module_registrations','module_tutor_assignments','base44_marks_conflicts'];
    const existingRows=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+tables.map(()=>'?').join(',')+",'base44_student_import_map')").bind(...tables).all();
    const existing=new Set((existingRows.results||[]).map(row=>row.name));
    const dependencies={};
    for(const table of tables){
      if(!existing.has(table)){dependencies[table]=0;continue;}
      const row=await env.DB.prepare('SELECT COUNT(*) AS n FROM '+table+' WHERE module_id=?').bind(moduleId).first();
      dependencies[table]=Number(row?.n||0);
    }

    const statements=[];
    if(existing.has('base44_student_import_map')){
      statements.push(
       env.DB.prepare("DELETE FROM base44_student_import_map WHERE entity_name='StudentResult' AND destination_id IN (SELECT id FROM student_module_results WHERE module_id=?)").bind(moduleId),
       env.DB.prepare("DELETE FROM base44_student_import_map WHERE entity_name='Assignment' AND destination_id IN (SELECT id FROM course_assignments WHERE module_id=?)").bind(moduleId),
       env.DB.prepare("DELETE FROM base44_student_import_map WHERE entity_name='Exam' AND destination_id IN (SELECT id FROM course_assessments WHERE module_id=?)").bind(moduleId),
       env.DB.prepare("DELETE FROM base44_student_import_map WHERE entity_name='CourseUnit' AND destination_id=?").bind(moduleId)
      );
    }
    // These tables use ON DELETE SET NULL in the schema, so explicitly remove the
    // module-owned records instead of leaving them behind as course-wide records.
    const deleteOrder=['course_assignments','course_assessments','course_lessons','course_timetable','course_live_classes','student_module_results','student_module_manual_marks','student_module_registrations','module_tutor_assignments','base44_marks_conflicts'];
    for(const table of deleteOrder)if(existing.has(table))statements.push(env.DB.prepare('DELETE FROM '+table+' WHERE module_id=?').bind(moduleId));
    statements.push(env.DB.prepare('DELETE FROM course_modules WHERE id=?').bind(moduleId));
    statements.push(env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'lms_module_deleted_with_linked_data','course_module',JSON.stringify({moduleId,title:module.title,dependencies})));
    await env.DB.batch(statements);
    const deletedTotal=Object.values(dependencies).reduce((sum,value)=>sum+Number(value||0),0);
    return json({moduleId,title:module.title,deleted:true,archived:false,deletedRecords:dependencies,deletedTotal,message:'The module and all module-linked academic records were permanently deleted. Student accounts, enrolments, admission numbers and unrelated modules were not changed.'});
   } catch(cause) {
    console.error('Navstar module deletion failed',JSON.stringify({reference:failureReference,message:String(cause?.message||cause),stack:String(cause?.stack||'').slice(0,1800)}));
    return json({error:'Module deletion failed. The database transaction was not completed; existing records have been preserved.',reference:failureReference,detail:String(cause?.message||'Database operation failed.').slice(0,300)},500);
   }
  }

  return error('Unknown learning action.');
  } catch(cause) { console.error('Navstar learning API failed',JSON.stringify({reference:requestReference,message:String(cause?.message||cause),stack:String(cause?.stack||'').slice(0,1800)})); return json({error:'The service could not save this change. Existing records have not been deleted.',reference:requestReference,detail:String(cause?.message||'Database operation failed.').slice(0,300)},500); }
}