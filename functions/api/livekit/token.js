import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';

function base64url(value) {
 const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value);
 let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function signToken(apiKey,apiSecret,roomName,identity,name) {
 const now=Math.floor(Date.now()/1000),header=base64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
 const payload=base64url(JSON.stringify({iss:apiKey,sub:identity,name,nbf:now-5,iat:now,exp:now+3600,video:{roomJoin:true,room:roomName,canPublish:true,canSubscribe:true,canPublishData:true}}));
 const input=header+'.'+payload;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(apiSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(input));
 return input+'.'+base64url(signature);
}
export async function onRequestPost({request,env}) {
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Meeting service is unavailable.',503);
 if(!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET||!env.LIVEKIT_URL)return error('LiveKit is not connected yet. Configure LIVEKIT_API_KEY, LIVEKIT_API_SECRET and LIVEKIT_URL in Cloudflare Pages.',503);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid meeting join request.');}
 const meetingId=safeString(body.meetingId,80),password=safeString(body.password,100),displayName=safeString(body.displayName,80)||'Guest participant';
 if(!meetingId||password.length<8)return error('Enter the meeting password to continue.');
 if(await rateLimited(env.DB,request,'livekit-room-join',{maximum:12,minutes:10},meetingId))return error('Too many join attempts. Please wait before trying again.',429);
 const meeting=await env.DB.prepare(`SELECT l.id,l.course_id,l.module_id,l.title,l.starts_at,l.ends_at,l.status,l.room_name,l.join_password_salt,l.join_password_hash,c.title AS course_title
  FROM course_live_classes l JOIN courses c ON c.id=l.course_id WHERE l.id=?`).bind(meetingId).first();
 if(!meeting||!meeting.room_name||!meeting.join_password_hash||!meeting.join_password_salt)return error('This meeting is not configured for a Navstar hosted room.',404);
 if(meeting.status==='cancelled'||meeting.status==='completed')return error('This meeting is closed.',410);
 if(!await verifyPassword(password,meeting.join_password_salt,meeting.join_password_hash))return error('The meeting password is incorrect.',403);
 const user=await getSession(request,env);
 let identity='guest-'+uuid(),participantName=displayName;
 if(user){
  if(user.role==='student'){
   const enrolled=await env.DB.prepare("SELECT id FROM enrollments WHERE course_id=? AND lower(email)=lower(?) AND status='accepted' LIMIT 1").bind(meeting.course_id,user.email).first();
   if(!enrolled)return error('Your account is not enrolled in this course.',403);
  }else if(user.role==='tutor'){
   const assigned=await env.DB.prepare('SELECT id FROM course_tutor_assignments WHERE course_id=? AND tutor_user_id=? UNION SELECT mt.id FROM module_tutor_assignments mt WHERE mt.module_id=? AND mt.tutor_user_id=? LIMIT 1').bind(meeting.course_id,user.id,meeting.module_id,user.id).first();
   if(!assigned)return error('You are not assigned to this course or module.',403);
  }else if(!['admin','principal'].includes(user.role))return error('This account cannot join the meeting.',403);
  identity=user.id;participantName=user.name||displayName;
 }
 const serverUrl=String(env.LIVEKIT_URL).trim().replace(/^https:/i,'wss:').replace(/^http:/i,'ws:').replace(/\/$/,'');
 if(!/^wss:\/\//i.test(serverUrl))return error('LIVEKIT_URL must be a secure wss:// address.',503);
 const token=await signToken(env.LIVEKIT_API_KEY,env.LIVEKIT_API_SECRET,meeting.room_name,identity,participantName);
 return json({serverUrl,participantToken:token,canManageMinutes:Boolean(user&&(user.role==='admin'||user.role==='principal'||meeting.created_by===user.id)),meeting:{id:meeting.id,title:meeting.title,courseTitle:meeting.course_title,startsAt:meeting.starts_at,endsAt:meeting.ends_at},participant:{identity,name:participantName}});
}
