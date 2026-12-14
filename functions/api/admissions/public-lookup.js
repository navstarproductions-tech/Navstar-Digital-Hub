import { error, isSameOrigin, json, readJson, safeString } from '../../_shared/http.js';

const digest=async value=>{const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');};
const normalizePhone=value=>{const digits=String(value||'').replace(/\D/g,'');if(digits.startsWith('254')&&digits.length===12)return digits;if(digits.startsWith('0')&&digits.length===10)return '254'+digits.slice(1);if(digits.length===9)return '254'+digits;return '';};
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Request rejected.',403);
 if(!env.DB)return error('Admissions lookup is temporarily unavailable.',503);
 let body;try{body=await readJson(request,2048)}catch{return error('Enter your National ID and registered phone number.');}
 const nationalId=safeString(body.nationalId,30).replace(/\s/g,'');
 const phone=normalizePhone(body.phone);
 if(!/^\d{6,12}$/.test(nationalId)||!phone)return error('Enter a valid National ID and phone number.');
 const ip=request.headers.get('CF-Connecting-IP')||'unknown',key=await digest(ip);
 const recent=await env.DB.prepare("SELECT COUNT(*) AS total FROM api_rate_limits WHERE scope='public-admissions-lookup' AND key_hash=? AND created_at>=datetime('now','-15 minutes')").bind(key).first();
 if(Number(recent?.total||0)>=12)return error('Too many attempts. Please wait 15 minutes and try again.',429);
 await env.DB.prepare("INSERT INTO api_rate_limits(id,scope,key_hash,created_at) VALUES(?,?,?,datetime('now'))").bind(crypto.randomUUID(),'public-admissions-lookup',key).run();
 const identityFilter="REPLACE(REPLACE(REPLACE(COALESCE(e.identity_number,''),' ',''),'-',''),'/','')";
 const phoneFilter="REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(e.phone,''),'+',''),' ',''),'-',''),'(',''),')','')";
 const validPair=await env.DB.prepare(`SELECT e.id FROM enrollments e WHERE ${identityFilter}=? AND ${phoneFilter} IN (?,?) LIMIT 1`).bind(nationalId,phone,'0'+phone.slice(3)).first();
 if(!validPair)return json({verified:false,message:'We could not match those details. Check that you entered the same National ID and phone number used in your application.'});
 const matches=await env.DB.prepare(`SELECT e.id,e.display_ref AS applicationReference,e.full_name AS applicantName,e.identity_number,e.phone,e.email,e.preferred_intake AS intake,e.status,e.payment_status AS paymentStatus,e.admission_number AS admissionNumber,e.created_at AS appliedAt,c.id AS courseId,c.title AS courseTitle,c.duration,c.price
  FROM enrollments e JOIN courses c ON c.id=e.course_id
  WHERE ${identityFilter}=?
  ORDER BY e.created_at DESC LIMIT 20`).bind(nationalId).all();
 const email=matches.results[0].email;
 const ids=matches.results.map(row=>row.id);
 const letters=[];
 for(const id of ids){const rows=await env.DB.prepare('SELECT id,letter_type AS letterType,subject,body,created_at AS createdAt FROM enrollment_letters WHERE enrollment_id=? ORDER BY created_at DESC').bind(id).all();letters.push(...(rows.results||[]).map(row=>({...row,source:'admissions',enrollmentId:id})));}
 const academic=await env.DB.prepare(`SELECT l.id,l.letter_no AS letterNo,l.document_type AS documentType,l.title,l.body,l.issued_at AS issuedAt,c.title AS courseTitle
  FROM student_academic_letters l JOIN users u ON u.id=l.user_id JOIN courses c ON c.id=l.course_id
  WHERE lower(u.email)=lower(?) AND l.status='issued' ORDER BY l.issued_at DESC LIMIT 30`).bind(email).all();
 const safeApplications=matches.results.map(row=>({id:row.id,applicationReference:row.applicationReference,applicantName:row.applicantName,intake:row.intake,status:row.status,paymentStatus:row.paymentStatus,admissionNumber:row.admissionNumber,appliedAt:row.appliedAt,courseId:row.courseId,courseTitle:row.courseTitle,duration:row.duration,price:row.price}));
 return json({verified:true,applications:safeApplications,letters,academicLetters:academic.results||[]});
}
