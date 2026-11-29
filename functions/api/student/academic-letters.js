import { getSession } from '../../_shared/auth.js';
import { error,json } from '../../_shared/http.js';

export async function onRequestGet({request,env}) {
  if(!env.DB)return error('Academic letters are unavailable.',503);
  const user=await getSession(request,env);
  if(!user)return error('Sign in required.',401);
  if(user.role!=='student')return error('Student access only.',403);
  const rows=await env.DB.prepare(`
    SELECT l.id,l.letter_no AS letterNo,l.document_type AS documentType,l.title,l.body,
      l.snapshot_json AS snapshotJson,l.status,l.issued_at AS issuedAt,c.title AS courseTitle
    FROM student_academic_letters l JOIN courses c ON c.id=l.course_id
    WHERE l.user_id=? AND l.status='issued'
    ORDER BY l.issued_at DESC
  `).bind(user.id).all();
  return json({letters:(rows.results||[]).map(row=>{let snapshot={};try{snapshot=JSON.parse(row.snapshotJson||'{}')}catch{}return {...row,snapshot};})});
}
