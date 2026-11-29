import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { checkGraduationRequirements } from '../../_shared/graduation-requirements.js';

export async function onRequestGet({request,env}) {
  if(!env.DB)return error('Academic letter service is unavailable.',503);
  const access=await requireRole(request,env,['admin','principal']);
  if(access.response)return access.response;
  const rows=await env.DB.prepare(`
    SELECT l.id,l.user_id AS userId,l.course_id AS courseId,l.letter_no AS letterNo,
      l.document_type AS documentType,l.title,l.body,l.snapshot_json AS snapshotJson,
      l.status,l.issued_at AS issuedAt,u.name AS studentName,u.email,c.title AS courseTitle,
      (SELECT e.admission_number FROM enrollments e WHERE e.course_id=l.course_id AND lower(e.email)=lower(u.email) AND e.status='accepted' ORDER BY e.created_at DESC LIMIT 1) AS admissionNumber
    FROM student_academic_letters l JOIN users u ON u.id=l.user_id JOIN courses c ON c.id=l.course_id
    ORDER BY l.issued_at DESC LIMIT 1000
  `).all();
  return json({letters:(rows.results||[]).map(row=>{let snapshot={};try{snapshot=JSON.parse(row.snapshotJson||'{}')}catch{}return {...row,snapshot};})});
}

export async function onRequestPost({request,env}) {
  if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
  if(!env.DB)return error('Academic letter service is unavailable.',503);
  const access=await requireRole(request,env,['admin']);
  if(access.response)return access.response;
  let body;try{body=await readJson(request,12000)}catch{return error('Invalid academic letter request.');}
  const studentId=safeString(body.studentId,80),courseId=safeString(body.courseId,80);
  const documentType=safeString(body.documentType,30);
  const title=safeString(body.title,160);
  const letterBody=String(body.body||'').trim().slice(0,8000);
  if(!studentId||!courseId||!['recommendation','completion'].includes(documentType))return error('Select a student, course and valid letter type.');
  if(title.length<4||letterBody.length<40)return error('Enter a clear title and a letter body of at least 40 characters.');
  const student=await env.DB.prepare(`
    SELECT u.id,u.name,u.email,c.title AS courseTitle,e.admission_number
    FROM users u JOIN enrollments e ON lower(e.email)=lower(u.email) AND e.course_id=? AND e.status='accepted'
    JOIN courses c ON c.id=e.course_id
    WHERE u.id=? AND COALESCE(u.role,'')='student'
    ORDER BY e.created_at DESC LIMIT 1
  `).bind(courseId,studentId).first();
  if(!student)return error('The selected student does not have an accepted enrolment in this course.',409);
  if(documentType==='completion'){
    const graduate=await env.DB.prepare("SELECT id FROM student_graduation_records WHERE user_id=? AND course_id=? AND status='graduated'").bind(studentId,courseId).first();
    if(!graduate)return error('A completion letter can only be issued after the student is recorded as Graduated.',409);
    const requirements=await checkGraduationRequirements(env.DB,studentId,courseId);
    if(!requirements.ok)return json({error:'The student does not meet all active completion requirements.',failedRequirements:requirements.failed},409);
  }
  const year=String(new Date().getFullYear());
  const sequence=await env.DB.prepare(`INSERT INTO academic_letter_sequences(year,last_number) VALUES(?,1)
    ON CONFLICT(year) DO UPDATE SET last_number=last_number+1 RETURNING last_number`).bind(year).first();
  if(!sequence?.last_number)return error('A permanent letter number could not be allocated. Please retry.',503);
  const letterNo='NDH/LET/'+year+'/'+String(sequence.last_number).padStart(5,'0');
  const id=uuid(),issuedAt=new Date().toISOString();
  const snapshot={studentName:student.name,email:student.email,admissionNumber:student.admission_number||'',courseTitle:student.courseTitle,letterNo,documentType,title,body:letterBody,issuedAt,institutionName:'NAVSTAR DIGITAL HUB',motto:'HOME OF TECHNOCRATS'};
  await env.DB.prepare(`INSERT INTO student_academic_letters(id,user_id,course_id,letter_no,document_type,title,body,snapshot_json,issued_by)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(id,studentId,courseId,letterNo,documentType,title,letterBody,JSON.stringify(snapshot),access.user.id).run();
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
    .bind(uuid(),access.user.id,'academic_'+documentType+'_letter_issued','academic_letter',id).run();
  return json({saved:true,letter:{id,userId:studentId,courseId,letterNo,documentType,title,body:letterBody,snapshot,status:'issued',issuedAt,studentName:student.name,courseTitle:student.courseTitle,admissionNumber:student.admission_number||''}});
}
