import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

function base64url(value) {
 const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value);
 let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function signToken(apiKey,apiSecret,roomName,identity,name,isHost=false) {
 const now=Math.floor(Date.now()/1000),header=base64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
 // 24-hour access token. Navstar issues a fresh token on the next authenticated join/reconnect.
 const payload=base64url(JSON.stringify({iss:apiKey,sub:identity,name,nbf:now-5,iat:now,exp:now+86400,video:{roomJoin:true,room:roomName,canPublish:true,canSubscribe:true,canPublishData:true,roomAdmin:isHost}}));
 const input=header+'.'+payload;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(apiSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(input));
 return input+'.'+base64url(signature);
}
async function createParticipantToken(env,meeting,body,user,request) {
 const password=safeString(body.password,100);
 const isPublic=Number(meeting.is_public)===1;
 const hostKey=safeString(body.hostKey,120),customerHost=isPublic?await getCustomerMeetingHost(request,env):null;
 const displayName=safeString(user?.name,80)||safeString(customerHost?.name,80)||safeString(body.displayName,80)||'Guest participant';
 const isHost=isPublic&&((customerHost&&customerHost.id===meeting.public_host_id)||(user&&user.id===meeting.created_by)||(Boolean(hostKey)&&Boolean(meeting.host_key_hash)&&await verifyPassword(hostKey,meeting.host_key_salt,meeting.host_key_hash)));
 const participantEmail=(safeString(user?.email,180)||safeString(customerHost?.email,180)||safeString(body.email,180)).toLowerCase();
 if(isPublic&&hostKey&&!isHost)return error('That host access key is incorrect. Join as an attendee without entering a host key, or check the key supplied when the meeting was created.',403);
 if(isPublic&&!user&&!customerHost)return error('Sign in with your Navstar account at /account before joining this public meeting.',401);
 const requestedRole=safeString(body.participantRole,60)||'Attendee';
 if(!isPublic&&!user)return error('Sign in through your Navstar portal to join this institutional meeting.',401);
 if(!isPublic&&user&&password.length>=8&&!await verifyPassword(password,meeting.join_password_salt,meeting.join_password_hash))return error('The meeting password is incorrect.',403);
 if(isPublic&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(participantEmail))return error('Enter a valid email address to identify yourself in this public meeting.');
 if(isPublic&&!isHost&&body.joinCode&&String(body.joinCode).replace(/[^a-z0-9]/gi,'').toLowerCase()!==String(meeting.meeting_code||'').replace(/[^a-z0-9]/gi,'').toLowerCase())return error('The meeting access code is incorrect.',403);
 const requiredFields=[];
 const details=body.details&&typeof body.details==='object'?body.details:{};
 if(isPublic&&!isHost){for(const field of requiredFields){if(!safeString(details[field],120))return error('Please complete the additional information required by the meeting host: '+field+'.');}}
 if(isPublic&&!isHost){
  const settings=(()=>{try{return JSON.parse(meeting.meeting_settings_json||'{}')}catch{return {}}})();
  if(settings.waitingRoom&&!settings.autoAdmit){
   const waiting=await env.DB.prepare('SELECT status FROM navstar_meeting_waiting_room WHERE meeting_id=? AND lower(email)=lower(?)').bind(meeting.id,participantEmail).first();
   if(!waiting){
    await env.DB.prepare("INSERT OR IGNORE INTO navstar_meeting_waiting_room(id,meeting_id,email,display_name,participant_role,details_json,status) VALUES(?,?,?,?,?,?,'waiting')")
      .bind(uuid(),meeting.id,participantEmail,displayName,requestedRole,JSON.stringify(details)).run();
    return json({waiting:true,message:'Your request has been sent to the host. Please keep this page open.'},202);
   }
   if(waiting.status==='denied')return error('The host did not admit this account to the meeting.',403);
   if(waiting.status!=='admitted')return json({waiting:true,message:'You are in the waiting room. The host will admit you shortly.'},202);
  }
 }
 let identity='guest-'+uuid(),participantName=displayName,participantRole=safeString(body.participantRole,60)||'Guest';
 if(isHost){identity='host-'+meeting.id;participantName=meeting.host_name||user?.name||displayName;participantRole=meeting.host_role||'Host';}
 else if(isPublic&&(user||customerHost)){identity=user?.id||customerHost.id;participantName=user?.name||customerHost.name||displayName;participantRole=user?.role||requestedRole;}
 if(!isPublic&&!user)return error('Sign in with your Navstar account to join an institutional meeting. Public meetings are available separately at /meet.',401);
 if(user&&!isPublic){
  if(user.role==='student'){const lifecycle=await env.DB.prepare('SELECT lifecycle_status FROM user_profiles WHERE user_id=?').bind(user.id).first().catch(()=>null);if(lifecycle&&lifecycle.lifecycle_status!=='active')return error('Your student lifecycle status does not currently permit joining live meetings.',403);}
  if(!['admin','principal'].includes(user.role)&&meeting.audience_type==='course'){
   const allowedAudience=user.role==='student'?await env.DB.prepare("SELECT id FROM enrollments WHERE course_id=? AND lower(email)=lower(?) AND status='accepted' LIMIT 1").bind(meeting.audience_course_id,user.email).first():user.role==='tutor'?await env.DB.prepare('SELECT id FROM course_tutor_assignments WHERE course_id=? AND tutor_user_id=? LIMIT 1').bind(meeting.audience_course_id,user.id).first():null;
   if(!allowedAudience)return error('This meeting is limited to members of the selected course.',403);
  }
  if(!['admin','principal'].includes(user.role)&&meeting.audience_type==='module'){
   const allowedAudience=user.role==='student'?await env.DB.prepare("SELECT id FROM enrollments WHERE course_id=? AND lower(email)=lower(?) AND status='accepted' LIMIT 1").bind(meeting.audience_course_id,user.email).first():user.role==='tutor'?await env.DB.prepare('SELECT id FROM module_tutor_assignments WHERE module_id=? AND tutor_user_id=? LIMIT 1').bind(meeting.audience_module_id,user.id).first():null;
   if(!allowedAudience)return error('This meeting is limited to members assigned to the selected module.',403);
  }
  const permission=await env.DB.prepare('SELECT can_join FROM navstar_meeting_role_permissions WHERE role=?').bind(user.role).first().catch(()=>null);
  if(permission&&Number(permission.can_join)!==1&&!['admin','principal'].includes(user.role))return error('Your account is not currently allowed to join meetings.',403);
  if(meeting.access_type==='invite'&&meeting.created_by!==user.id&&!['admin','principal'].includes(user.role)){
   const invitation=await env.DB.prepare('SELECT id FROM navstar_meeting_invitations WHERE meeting_id=? AND lower(email)=lower(?)').bind(meeting.id,user.email).first();
   if(!invitation)return error('This meeting is restricted to invited email accounts.',403);
  }
  identity=user.id;participantName=user.name||displayName;participantRole=user.role||'Member';
 }else if(!user&&meeting.access_type==='invite')return error('Sign in with an invited Navstar account to join this meeting.',403);
 const serverUrl=String(env.LIVEKIT_URL).trim().replace(/^https:/i,'wss:').replace(/^http:/i,'ws:').replace(/\/$/,'');
 if(!/^wss:\/\//i.test(serverUrl))return error('LIVEKIT_URL must be a secure wss:// address.',503);
 const token=await signToken(env.LIVEKIT_API_KEY,env.LIVEKIT_API_SECRET,meeting.room_name,identity,participantName,isHost);
 await env.DB.prepare(`INSERT INTO navstar_meeting_participants(id,meeting_id,user_id,identity,display_name,participant_role,is_host,participant_email,participant_details_json)
  VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(meeting_id,identity) DO UPDATE SET user_id=excluded.user_id,display_name=excluded.display_name,participant_role=excluded.participant_role,participant_email=excluded.participant_email,participant_details_json=excluded.participant_details_json,is_host=excluded.is_host,last_joined_at=CURRENT_TIMESTAMP,last_left_at=NULL`)
  .bind(uuid(),meeting.id,(user&&user.role!=='public_host'?user.id:null),identity,participantName,participantRole,isHost?1:0,participantEmail,JSON.stringify(details)).run();
 if(meeting.status==='scheduled')await env.DB.prepare("UPDATE navstar_meetings SET status='live',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='scheduled'").bind(meeting.id).run();
 return json({serverUrl,participantToken:token,canManageMinutes:Boolean(isHost||(user&&(user.id===meeting.created_by||['admin','principal'].includes(user.role)))),isHost,meeting:{id:meeting.id,title:meeting.title,description:meeting.description,agenda:meeting.agenda,courseTitle:meeting.is_public?'Public meeting':(meeting.host_name||'Navstar meeting'),startsAt:meeting.starts_at,endsAt:meeting.ends_at,theme:meeting.theme||'navstar-blue',coverImageUrl:meeting.cover_image_url||'',settings:(()=>{try{return JSON.parse(meeting.meeting_settings_json||'{}')}catch{return {}}})(),isPublic:isPublic,isUniversal:true},participant:{identity,name:participantName,role:participantRole}});
}
export async function onRequestPost({request,env}) {
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Meeting service is unavailable.',503);
 if(!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET||!env.LIVEKIT_URL)return error('LiveKit is not connected yet. Configure LIVEKIT_API_KEY, LIVEKIT_API_SECRET and LIVEKIT_URL in Cloudflare Pages.',503);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid meeting join request.');}
 const meetingId=safeString(body.meetingId,80);
 if(!meetingId)return error('Meeting ID is required.');
 if(await rateLimited(env.DB,request,'livekit-room-join',{maximum:12,minutes:10},meetingId))return error('Too many join attempts. Please wait before trying again.',429);
 const user=await getSession(request,env);
 const universal=await env.DB.prepare('SELECT id,title,description,agenda,starts_at,ends_at,status,room_name,access_type,join_password_salt,join_password_hash,created_by,is_public,host_name,host_role,host_key_salt,host_key_hash,theme,public_host_id,meeting_code,required_fields_json,cover_image_url,meeting_settings_json FROM navstar_meetings WHERE id=?').bind(meetingId).first().catch(()=>null);
 if(universal){
  if(universal.status==='cancelled'||universal.status==='completed')return error('This meeting is closed.',410);
  if(user?.mustChangePassword)return error('Change your temporary password before joining meetings.',403);
  return createParticipantToken(env,universal,body,user,request);
 }
 const password=safeString(body.password,100),displayName=safeString(body.displayName,80)||'Guest participant';
 if(password.length<8)return error('Enter the meeting password to continue.');
 const meeting=await env.DB.prepare(`SELECT l.id,l.course_id,l.module_id,l.title,l.starts_at,l.ends_at,l.status,l.room_name,l.join_password_salt,l.join_password_hash,c.title AS course_title
  FROM course_live_classes l JOIN courses c ON c.id=l.course_id WHERE l.id=?`).bind(meetingId).first();
 if(!meeting||!meeting.room_name||!meeting.join_password_hash||!meeting.join_password_salt)return error('This meeting is not configured for a Navstar hosted room.',404);
 if(meeting.status==='cancelled'||meeting.status==='completed')return error('This meeting is closed.',410);
 if(!await verifyPassword(password,meeting.join_password_salt,meeting.join_password_hash))return error('The meeting password is incorrect.',403);
 let identity='guest-'+uuid(),participantName=displayName;
 if(user){
  if(user.mustChangePassword)return error('Change your temporary password before joining meetings.',403);
  if(user.role==='student'){
   const enrolled=await env.DB.prepare("SELECT id FROM enrollments WHERE course_id=? AND lower(email)=lower(?) AND status='accepted' LIMIT 1").bind(meeting.course_id,user.email).first();
   if(!enrolled)return error('Your account is not enrolled in this course.',403);
  }else if(user.role==='tutor'){
   const assigned=await env.DB.prepare('SELECT id FROM course_tutor_assignments WHERE course_id=? AND tutor_user_id=? UNION SELECT mt.id FROM module_tutor_assignments mt WHERE mt.module_id=? AND mt.tutor_user_id=? LIMIT 1').bind(meeting.course_id,user.id,meeting.module_id,user.id).first();
   if(!assigned)return error('You are not assigned to this course or module.',403);
  }else if(!['admin','principal'].includes(user.role))return error('This account cannot join this course meeting.',403);
  identity=user.id;participantName=user.name||displayName;
 }
 const serverUrl=String(env.LIVEKIT_URL).trim().replace(/^https:/i,'wss:').replace(/^http:/i,'ws:').replace(/\/$/,'');
 if(!/^wss:\/\//i.test(serverUrl))return error('LIVEKIT_URL must be a secure wss:// address.',503);
 const token=await signToken(env.LIVEKIT_API_KEY,env.LIVEKIT_API_SECRET,meeting.room_name,identity,participantName);
 return json({serverUrl,participantToken:token,canManageMinutes:Boolean(user&&(user.role==='admin'||user.role==='principal'||meeting.created_by===user.id)),meeting:{id:meeting.id,title:meeting.title,courseTitle:meeting.course_title,startsAt:meeting.starts_at,endsAt:meeting.ends_at},participant:{identity,name:participantName}});
}
