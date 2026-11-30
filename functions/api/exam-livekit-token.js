import { getSession } from '../_shared/auth.js';
import { error, isSameOrigin, json, safeString } from '../_shared/http.js';

function base64url(value){
 const bytes=typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value);
 let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function signExamToken(env,roomName,identity,name,canPublish,canSubscribe){
 const now=Math.floor(Date.now()/1000),header=base64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
 const payload=base64url(JSON.stringify({iss:env.LIVEKIT_API_KEY,sub:identity,name,nbf:now-5,iat:now,exp:now+3600,video:{roomJoin:true,room:roomName,canPublish,canSubscribe,canPublishData:false,roomAdmin:false}}));
 const input=header+'.'+payload,key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.LIVEKIT_API_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return input+'.'+base64url(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(input)));
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 const user=await getSession(request,env);if(!user)return error('Sign in to access the live examination camera.',401);
 if(!env.DB||!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET||!env.LIVEKIT_URL)return error('LiveKit exam camera is not configured. Check the existing LiveKit connection in Cloudflare Pages.',503);
 let body;try{body=await request.json();}catch{return error('Invalid live camera request.');}
 const attemptId=safeString(body.attemptId,80);if(!attemptId)return error('An examination attempt is required.');
 const row=await env.DB.prepare(`SELECT t.id,t.user_id,t.status,t.expires_at,a.id AS assessment_id,a.course_id,a.module_id,u.name AS student_name
  FROM exam_runtime_attempts t JOIN course_assessments a ON a.id=t.assessment_id JOIN users u ON u.id=t.user_id WHERE t.id=? LIMIT 1`).bind(attemptId).first();
 if(!row)return error('Examination attempt not found.',404);
 if(row.status!=='in_progress'||!row.expires_at||Date.parse(row.expires_at)<=Date.now())return error('This examination camera session is no longer active.',410);
 let canPublish=false,canSubscribe=false;
 if(user.role==='student'&&user.id===row.user_id)canPublish=true;
 else if(['admin','principal'].includes(user.role))canSubscribe=true;
 else if(user.role==='tutor'){
  const assigned=await env.DB.prepare(`SELECT id FROM course_tutor_assignments WHERE course_id=? AND tutor_user_id=?
   UNION SELECT mt.id FROM module_tutor_assignments mt WHERE mt.module_id=? AND mt.tutor_user_id=? LIMIT 1`).bind(row.course_id,user.id,row.module_id||'',user.id).first();
  if(!assigned)return error('You are not assigned to this examination course or module.',403);
  canSubscribe=true;
 }else return error('You are not authorised to access this examination camera.',403);
 const serverUrl=String(env.LIVEKIT_URL).trim().replace(/^https:/i,'wss:').replace(/^http:/i,'ws:').replace(/\/$/,'');
 if(!/^wss:\/\//i.test(serverUrl))return error('LiveKit requires a secure wss:// server URL.',503);
 const roomName='navstar-exam-'+String(row.id).replace(/[^a-zA-Z0-9_-]/g,'');
 const identity=(canPublish?'exam-student-':'exam-monitor-')+user.id;
 const token=await signExamToken(env,roomName,identity,user.name||row.student_name||'Navstar participant',canPublish,canSubscribe);
 return json({serverUrl,participantToken:token,roomName,role:canPublish?'student':'monitor',studentName:row.student_name});
}
