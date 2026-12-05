import { getSession, hashPassword, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';
import { getPublicHost, publicHostCookie } from '../../_shared/public-meeting-host.js';
import { sendCustomerNotice } from '../../_shared/notifications.js';

const adminRoles = ['admin', 'principal'];
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[n % 56]).join('');
const digestToken = async value => { const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)); return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''); };
const createResetToken = () => { const bytes=crypto.getRandomValues(new Uint8Array(32)); let raw=''; for(const b of bytes)raw+=String.fromCharCode(b); return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''); };

async function allowed(db, role, column) {
  const row = await db.prepare('SELECT can_create,can_join FROM navstar_meeting_role_permissions WHERE role=?').bind(role).first().catch(() => null);
  return row ? Number(row[column]) === 1 : true;
}

export async function onRequestGet({request,env}) {
  if (!env.DB) return error('Meetings database is unavailable.',503);
  const url=new URL(request.url);
  const accessCode=safeString(url.searchParams.get('joinCode'),20).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(accessCode){const meeting=await env.DB.prepare("SELECT id,title FROM navstar_meetings WHERE is_public=1 AND lower(replace(meeting_code,'-',''))=? AND status NOT IN ('completed','cancelled')").bind(accessCode).first();if(!meeting)return error('No active public meeting matches that access code.',404);return json({meeting:{id:meeting.id,title:meeting.title,meetingUrl:new URL('/meet/'+encodeURIComponent(meeting.id),request.url).toString()}});}
  const publicMeetingId=safeString(url.searchParams.get('publicMeeting'),80);
  if(publicMeetingId){const meeting=await env.DB.prepare('SELECT id,title,description,agenda,starts_at,ends_at,is_public,host_name,host_role,host_email,theme,required_fields_json,cover_image_url,meeting_settings_json FROM navstar_meetings WHERE id=? AND is_public=1').bind(publicMeetingId).first();if(!meeting)return error('Public meeting not found.',404);return json({meeting:{id:meeting.id,title:meeting.title,description:meeting.description,agenda:meeting.agenda,startsAt:meeting.starts_at,endsAt:meeting.ends_at,isPublic:true,hostName:meeting.host_name,hostRole:meeting.host_role,theme:meeting.theme,coverImageUrl:meeting.cover_image_url,settings:JSON.parse(meeting.meeting_settings_json||'{}'),requiredFields:JSON.parse(meeting.required_fields_json||'[]')}});}
  if(url.searchParams.get('publicHost')==='1'){
    const host=await getPublicHost(request,env),sessionUser=await getSession(request,env);
    const owner=sessionUser||host;
    const meetings=owner?(await env.DB.prepare(`SELECT id,title,description,agenda,starts_at,ends_at,status,meeting_code,room_name,cover_image_url,theme,meeting_settings_json,created_at FROM navstar_meetings WHERE ${sessionUser?'created_by=? AND is_public=1':'public_host_id=?'} ORDER BY created_at DESC LIMIT 100`).bind(owner.id).all()).results||[]:[];
    return json({authenticated:Boolean(owner),host:owner?{id:owner.id,name:owner.name,email:owner.email,phone:owner.phone||''}:null,meetings});
  }
  const user = await getSession(request,env);
  if (!user) return error('Sign in to access Navstar Meetings.',401);
  if (user.mustChangePassword) return error('Change your temporary password before using Meetings.',403);
  if(user.role==='student'){const lifecycle=await env.DB.prepare('SELECT lifecycle_status FROM user_profiles WHERE user_id=?').bind(user.id).first().catch(()=>null);if(lifecycle&&lifecycle.lifecycle_status!=='active')return error('Your student lifecycle status does not currently permit access to live meetings. Contact the administration office for assistance.',403);}
  if (!adminRoles.includes(user.role)&&!await allowed(env.DB,user.role,'can_join')) return error('Your account is not currently allowed to join meetings.',403);
  const rows = await env.DB.prepare(`
    SELECT DISTINCT m.id,m.title,m.description,m.room_name,m.starts_at,m.ends_at,m.status,m.access_type,m.created_by,m.created_at,
      CASE WHEN m.is_public=1 THEN m.host_name ELSE owner.name END AS organiser_name,
      CASE WHEN m.created_by=? THEN 1 ELSE 0 END AS is_organiser,
      CASE WHEN m.created_by=? OR ?=1 THEN 1 ELSE 0 END AS can_manage,
      CASE WHEN i.id IS NOT NULL THEN 1 ELSE 0 END AS is_invited
    FROM navstar_meetings m
    JOIN users owner ON owner.id=m.created_by
    LEFT JOIN navstar_meeting_invitations i ON i.meeting_id=m.id AND lower(i.email)=lower(?)
    WHERE (?=1 OR m.created_by=? OR i.id IS NOT NULL OR (m.is_public=0 AND m.access_type='link'))
      AND (?=1 OR m.audience_type='all' OR (m.audience_type IN ('course','module') AND ((?='student' AND EXISTS(SELECT 1 FROM enrollments e WHERE e.course_id=m.audience_course_id AND lower(e.email)=lower(?) AND e.status='accepted')) OR (?='tutor' AND (EXISTS(SELECT 1 FROM course_tutor_assignments ca WHERE ca.course_id=m.audience_course_id AND ca.tutor_user_id=?) OR EXISTS(SELECT 1 FROM module_tutor_assignments ma WHERE ma.module_id=m.audience_module_id AND ma.tutor_user_id=?))))))
    ORDER BY CASE WHEN m.status IN ('cancelled','completed') THEN 1 ELSE 0 END,m.starts_at IS NULL,m.starts_at DESC,m.created_at DESC
    LIMIT 200
  `).bind(user.id,user.id,adminRoles.includes(user.role)?1:0,user.email,adminRoles.includes(user.role)?1:0,user.id,adminRoles.includes(user.role)?1:0,user.role,user.email,user.role,user.id,user.id).all();
  let rolePermissions=[];
  if(adminRoles.includes(user.role)){
    const roles=await env.DB.prepare(`SELECT DISTINCT COALESCE(p.portal_role,u.role) AS role FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE u.status='active' AND COALESCE(p.portal_role,u.role) IS NOT NULL UNION SELECT role FROM navstar_meeting_role_permissions ORDER BY role`).all();
    const saved=await env.DB.prepare('SELECT role,can_create,can_join FROM navstar_meeting_role_permissions').all();
    const byRole=new Map((saved.results||[]).map(x=>[x.role,x]));
    rolePermissions=(roles.results||[]).filter(x=>!adminRoles.includes(x.role)).map(x=>({role:x.role,canCreate:byRole.has(x.role)?Number(byRole.get(x.role).can_create)===1:true,canJoin:byRole.has(x.role)?Number(byRole.get(x.role).can_join)===1:true}));
  }
  const courseRows=await env.DB.prepare("SELECT id,title FROM courses WHERE status='active' ORDER BY title").all().catch(()=>({results:[]}));
  const moduleRows=await env.DB.prepare('SELECT id,title,course_id FROM course_modules WHERE status<>\'archived\' ORDER BY title').all().catch(()=>({results:[]}));
  return json({meetings:rows.results||[],role:user.role,canCreate:await allowed(env.DB,user.role,'can_create'),rolePermissions,courses:courseRows.results||[],modules:moduleRows.results||[]});
}

export async function onRequestPost({request,env}) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.',403);
  if (!env.DB) return error('Meetings database is unavailable.',503);
  let body; try { body=await readJson(request,12000); } catch { return error('Invalid meeting request.'); }
  const action=safeString(body.action,30)||'create';
  if(action==='public_host_recovery_request'){
    if(await rateLimited(env.DB,request,'public-meeting-host-recovery',{maximum:4,minutes:60}))return error('Too many reset requests. Please wait and try again.',429);
    const email=safeString(body.email,180).toLowerCase();
    if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return error('Enter the email address used for your public meeting account.');
    const account=await env.DB.prepare('SELECT id,email FROM navstar_public_hosts WHERE lower(email)=lower(?)').bind(email).first();
    if(account){
      if(!env.RESEND_API_KEY||!env.MAIL_FROM)return error('Password-reset email is temporarily unavailable. Please try again later.',503);
      const token=createResetToken(),tokenHash=await digestToken(token),expiresAt=new Date(Date.now()+15*60*1000).toISOString();
      await env.DB.prepare('UPDATE navstar_public_hosts SET password_reset_token_hash=?,password_reset_expires_at=? WHERE id=?').bind(tokenHash,expiresAt,account.id).run();
      const resetUrl=new URL('/meet?resetToken='+encodeURIComponent(token),request.url).toString();
      const sent=await sendCustomerNotice(env,{email:account.email,subject:'Reset your Navstar public meeting password',message:'A password reset was requested for your Navstar public meeting account. Open the secure link below to create a new password. The link expires in 15 minutes and can be used once.\\n\\n'+resetUrl+'\\n\\nIf you did not request this reset, ignore this email.'});
      if(!sent.some(x=>x.status==='fulfilled'&&x.value?.ok!==false)){await env.DB.prepare('UPDATE navstar_public_hosts SET password_reset_token_hash=NULL,password_reset_expires_at=NULL WHERE id=?').bind(account.id).run();return error('The password-reset email could not be delivered. Please try again later.',502);}
    }
    return json({sent:true,message:'If that email belongs to a public meeting account, a password-reset link has been sent. Check your inbox. The link is valid for 15 minutes.'});
  }
  if(action==='public_host_recovery_complete'){
    const resetToken=String(body.resetToken||''),password=String(body.password??''),confirmPassword=String(body.confirmPassword??'');
    if(resetToken.length<32)return error('This password-reset link is invalid. Request a new link.');
    if(password.length<8||password.length>128)return error('Use a password between 8 and 128 characters.');
    if(password!==confirmPassword)return error('Your passwords do not match.');
    const tokenHash=await digestToken(resetToken);
    const account=await env.DB.prepare("SELECT id,name,email,phone FROM navstar_public_hosts WHERE password_reset_token_hash=? AND julianday(password_reset_expires_at)>julianday('now')").bind(tokenHash).first();
    if(!account){
      const used=await env.DB.prepare('SELECT id FROM navstar_public_hosts WHERE password_reset_token_hash=?').bind('used:'+tokenHash).first();
      return error(used?'This password-reset link has already been used. Request a new link if you still need to reset your password.':'This password-reset link has expired or is invalid. Request a new link.',403);
    }
    const hashed=await hashPassword(password);
    const changed=await env.DB.prepare('UPDATE navstar_public_hosts SET password_salt=?,password_hash=?,password_reset_token_hash=?,password_reset_expires_at=NULL,last_login_at=CURRENT_TIMESTAMP WHERE id=? AND password_reset_token_hash=?').bind(hashed.salt,hashed.hash,'used:'+tokenHash,account.id,tokenHash).run();
    if(Number(changed?.meta?.changes??0)<1)return error('This password-reset link has already been used. Request a new link.',403);
    return json({recovered:true,host:{id:account.id,name:account.name,email:account.email,phone:account.phone||''}},200,{'Set-Cookie':await publicHostCookie(account,env.LIVEKIT_API_SECRET)});
  }
  if(action==='public_host_logout')return json({loggedOut:true},200,{'Set-Cookie':'navstar_public_host=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'});
  if(action==='public_host_register'||action==='public_host_login'){
    if(await rateLimited(env.DB,request,'public-meeting-host-auth',{maximum:8,minutes:15}))return error('Too many attempts. Please wait and try again.',429);
    const name=safeString(body.name,120),email=safeString(body.email,180).toLowerCase(),phone=safeString(body.phone,32),password=String(body.password??''),confirmPassword=String(body.confirmPassword??'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8)return error('Enter a valid email and a password with at least 8 characters.');
    let host;
    if(action==='public_host_register'){
      if(name.trim().split(/\s+/).length<2)return error('Enter your full names.');
      if(!/^\+?[0-9 ()-]{7,20}$/.test(phone))return error('Enter a valid phone number.');
      if(password!==confirmPassword)return error('Your passwords do not match.');
      const existing=await env.DB.prepare('SELECT id FROM navstar_public_hosts WHERE lower(email)=lower(?)').bind(email).first();
      if(existing)return error('An account already exists for this email. Sign in instead.',409);
      const hashed=await hashPassword(password),id=uuid();
      await env.DB.prepare('INSERT INTO navstar_public_hosts(id,name,email,phone,password_salt,password_hash) VALUES(?,?,?,?,?,?)').bind(id,name,email,phone,hashed.salt,hashed.hash).run();
      host={id,name,email,phone};
    }else{
      const account=await env.DB.prepare('SELECT id,name,email,phone,password_salt,password_hash FROM navstar_public_hosts WHERE lower(email)=lower(?)').bind(email).first();
      const passwordValid=account&&(await verifyPassword(password,account.password_salt,account.password_hash)||(password.trim()!==password&&await verifyPassword(password.trim(),account.password_salt,account.password_hash)));
      if(!passwordValid)return error('Email or password is incorrect. Check the email used when you registered, or use Forgot password to reset this public meeting account.',403);
      await env.DB.prepare('UPDATE navstar_public_hosts SET last_login_at=CURRENT_TIMESTAMP WHERE id=?').bind(account.id).run();
      host={id:account.id,name:account.name,email:account.email,phone:account.phone||''};
    }
    return json({authenticated:true,host:{id:host.id,name:host.name,email:host.email,phone:host.phone||''}},200,{'Set-Cookie':await publicHostCookie(host,env.LIVEKIT_API_SECRET)});
  }
  if(action==='public_create'){
    if(await rateLimited(env.DB,request,'public-meeting-create',{maximum:6,minutes:60}))return error('Too many public meetings have been created from this connection. Please try again later.',429);
    const sessionUser=await getSession(request,env),legacyHost=await getPublicHost(request,env);
    const host=sessionUser?{id:sessionUser.id,name:sessionUser.name,email:sessionUser.email}:legacyHost;
    if(!host)return error('Sign in to your Navstar account before creating a meeting.',401);
    if(sessionUser?.mustChangePassword)return error('Change your temporary password before creating a meeting.',403);
    const title=safeString(body.title,140),description=safeString(body.description,3000),agenda=safeString(body.agenda,5000),hostRole=safeString(body.hostRole,60)||'Host';
    const startsAt=safeString(body.startsAt,40),endsAt=safeString(body.endsAt,40),theme=safeString(body.theme,30)||'navstar-blue';
    const coverImageUrl=safeString(body.coverImageUrl,1000),settings=body.settings&&typeof body.settings==='object'?body.settings:{};
    const allowedFields=[];
    const requiredFields=Array.isArray(body.requiredFields)?[...new Set(body.requiredFields.filter(x=>allowedFields.includes(x)))]:[];
    if(title.length<3)return error('Enter a meeting title of at least 3 characters.');
    if(startsAt&&!datePattern.test(startsAt))return error('Enter a valid meeting start date and time.');
    if(endsAt&&!datePattern.test(endsAt))return error('Enter a valid meeting end date and time.');
    if(startsAt&&endsAt&&Date.parse(endsAt)<=Date.parse(startsAt))return error('Meeting end time must be later than its start time.');
    const joinCode=Array.from(crypto.getRandomValues(new Uint8Array(7)),n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%30]).join('');
    const meetingCode=joinCode.slice(0,3)+'-'+joinCode.slice(3);
    const passwordHash=await hashPassword(meetingCode),hostKey=randomPassword()+randomPassword().slice(0,8),hostHash=await hashPassword(hostKey);
    const id=uuid(),roomName='navstar-public-'+id.replace(/[^a-zA-Z0-9-]/g,'').slice(0,52);
    const createdBy=sessionUser?.id||'navstar-public-meeting-host';
    await env.DB.prepare(`INSERT INTO navstar_meetings(id,title,description,agenda,room_name,starts_at,ends_at,access_type,join_password_salt,join_password_hash,created_by,is_public,host_name,host_role,host_key_salt,host_key_hash,theme,host_email,audience_type,public_host_id,meeting_code,required_fields_json,cover_image_url,meeting_settings_json)
      VALUES(?,?,?,?,?,?,?,'link',?,?,?,1,?,?,?,?,?,?, 'all',?,?,?,?,?)`)
      .bind(id,title,description,agenda,roomName,startsAt||null,endsAt||null,passwordHash.salt,passwordHash.hash,createdBy,host.name,hostRole,hostHash.salt,hostHash.hash,theme,host.email,legacyHost&&!sessionUser?legacyHost.id:null,meetingCode,JSON.stringify(requiredFields),coverImageUrl,JSON.stringify({waitingRoom:Boolean(settings.waitingRoom),autoAdmit:Boolean(settings.autoAdmit),chatEnabled:settings.chatEnabled!==false,allowScreenShare:settings.allowScreenShare!==false,recordingNotice:settings.recordingNotice!==false,echoCancellation:settings.echoCancellation!==false,noiseSuppression:settings.noiseSuppression!==false,autoGainControl:settings.autoGainControl!==false,startMuted:Boolean(settings.startMuted),startCameraOff:Boolean(settings.startCameraOff),hideParticipantNames:Boolean(settings.hideParticipantNames)})).run();
    const meetingUrl=new URL('/meet/'+encodeURIComponent(id),request.url).toString();
    return json({created:true,meeting:{id,title,description,agenda,host_name:host.name,host_role:hostRole,host_email:host.email,is_public:1,theme,cover_image_url:coverImageUrl,required_fields:requiredFields,starts_at:startsAt||null,ends_at:endsAt||null,settings:{waitingRoom:Boolean(settings.waitingRoom),autoAdmit:Boolean(settings.autoAdmit)}},meetingUrl,joinCode:meetingCode,hostKey:sessionUser?null:hostKey,hostIdentity:'host-'+id},201);
  }
  const publicHost=await getPublicHost(request,env);
  const sessionUser=await getSession(request,env);
  const user=sessionUser|| (publicHost?{id:publicHost.id,name:publicHost.name,email:publicHost.email,role:'public_host'}:null);
  if (!user) return error('Sign in to manage meetings.',401);
  if (user.mustChangePassword) return error('Change your temporary password before using Meetings.',403);
  if (action==='create') {
    if (!adminRoles.includes(user.role)&&!await allowed(env.DB,user.role,'can_create')) return error('Your account is not currently allowed to create meetings.',403);
    const title=safeString(body.title,140),description=safeString(body.description,3000);
    const startsAt=safeString(body.startsAt,40),endsAt=safeString(body.endsAt,40);
    const accessType=body.accessType==='invite'?'invite':'link';
    const audienceType=['course','module'].includes(body.audienceType)?body.audienceType:'all';
    const audienceCourseId=safeString(body.audienceCourseId,100),audienceModuleId=safeString(body.audienceModuleId,100);
    if(audienceType==='course'&&!audienceCourseId)return error('Select the course that should access this meeting.');
    if(audienceType==='module'&&(!audienceCourseId||!audienceModuleId))return error('Select both the course and module for this meeting.');
    if (title.length<3) return error('Enter a meeting title of at least 3 characters.');
    if (startsAt&&!datePattern.test(startsAt)) return error('Enter a valid meeting start date and time.');
    if (endsAt&&!datePattern.test(endsAt)) return error('Enter a valid meeting end date and time.');
    if (startsAt&&endsAt&&Date.parse(endsAt)<=Date.parse(startsAt)) return error('Meeting end time must be later than its start time.');
    const inviteEmails=[...new Set(String(body.inviteEmails||'').replaceAll(String.fromCharCode(10),',').split(/[;,]/).map(x=>x.trim().toLowerCase()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)).filter(x=>x!==String(user.email||'').toLowerCase()))].slice(0,100);
    if(accessType==='invite'&&!inviteEmails.length)return error('Add at least one valid invitee email for an invitation-only meeting.');
    const suppliedPassword=safeString(body.joinPassword,100),password=suppliedPassword.length>=8?suppliedPassword:randomPassword();
    const passwordHash=await hashPassword(password),id=uuid(),roomName='navstar-'+id.replace(/[^a-zA-Z0-9-]/g,'').slice(0,60);
    await env.DB.prepare('INSERT INTO navstar_meetings(id,title,description,room_name,starts_at,ends_at,access_type,join_password_salt,join_password_hash,created_by,audience_type,audience_course_id,audience_module_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id,title,description,roomName,startsAt||null,endsAt||null,accessType,passwordHash.salt,passwordHash.hash,user.id,audienceType,audienceCourseId||null,audienceModuleId||null).run();
    if(inviteEmails.length) await env.DB.batch(inviteEmails.map(email=>env.DB.prepare('INSERT OR IGNORE INTO navstar_meeting_invitations(id,meeting_id,email,invited_by) VALUES(?,?,?,?)').bind(uuid(),id,email,user.id)));
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'meeting_created','navstar_meeting',id).run().catch(()=>undefined);
    const meetingUrl=new URL('/meet/'+encodeURIComponent(id),request.url).toString();
    return json({created:true,meeting:{id,title,description,room_name:roomName,starts_at:startsAt||null,ends_at:endsAt||null,status:'scheduled',access_type:accessType,organiser_name:user.name,is_organiser:1},meetingUrl,joinPassword:password,passwordGenerated:suppliedPassword.length<8,invitedCount:inviteEmails.length},201);
  }
  if(action==='set_role_permission'){
    if(!adminRoles.includes(user.role))return error('Only administrators can change meeting role permissions.',403);
    const role=safeString(body.role,60);
    if(!role||typeof body.canCreate!=='boolean'||typeof body.canJoin!=='boolean')return error('Choose a role and valid create/join permissions.');
    await env.DB.prepare(`INSERT INTO navstar_meeting_role_permissions(role,can_create,can_join,updated_by,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(role) DO UPDATE SET can_create=excluded.can_create,can_join=excluded.can_join,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP`).bind(role,body.canCreate?1:0,body.canJoin?1:0,user.id).run();
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'meeting_role_permission_updated','meeting_role',role).run().catch(()=>undefined);
    return json({updated:true,role,canCreate:body.canCreate,canJoin:body.canJoin});
  }
  const meetingId=safeString(body.meetingId,80);
  if(!meetingId)return error('Meeting ID is required.');
  const meeting=await env.DB.prepare('SELECT id,created_by,status FROM navstar_meetings WHERE id=?').bind(meetingId).first();
  if(!meeting)return error('Meeting not found.',404);
  const publicMeetingOwner=Boolean(publicHost&&await env.DB.prepare('SELECT id FROM navstar_meetings WHERE id=? AND public_host_id=?').bind(meetingId,publicHost.id).first());
  if(!(adminRoles.includes(user.role)||meeting.created_by===user.id||publicMeetingOwner))return error('Only the organiser or an administrator can manage this meeting.',403);
  if(action==='update_public_meeting'){
    const title=safeString(body.title,140),description=safeString(body.description,3000),agenda=safeString(body.agenda,5000);
    const startsAt=safeString(body.startsAt,40),endsAt=safeString(body.endsAt,40),theme=safeString(body.theme,30)||'navstar-blue';
    const coverImageUrl=safeString(body.coverImageUrl,1000),settings=body.settings&&typeof body.settings==='object'?body.settings:{};
    const requiredFields=[];
    if(title.length<3)return error('Enter a meeting title of at least 3 characters.');
    if(startsAt&&!datePattern.test(startsAt))return error('Enter a valid meeting start date and time.');
    if(endsAt&&!datePattern.test(endsAt))return error('Enter a valid meeting end date and time.');
    if(startsAt&&endsAt&&Date.parse(endsAt)<=Date.parse(startsAt))return error('Meeting end time must be later than its start time.');
    const settingsJson=JSON.stringify({waitingRoom:Boolean(settings.waitingRoom),autoAdmit:Boolean(settings.autoAdmit),chatEnabled:settings.chatEnabled!==false,allowScreenShare:settings.allowScreenShare!==false,recordingNotice:settings.recordingNotice!==false,echoCancellation:settings.echoCancellation!==false,noiseSuppression:settings.noiseSuppression!==false,autoGainControl:settings.autoGainControl!==false,startMuted:Boolean(settings.startMuted),startCameraOff:Boolean(settings.startCameraOff),hideParticipantNames:Boolean(settings.hideParticipantNames)});
    await env.DB.prepare('UPDATE navstar_meetings SET title=?,description=?,agenda=?,starts_at=?,ends_at=?,theme=?,cover_image_url=?,required_fields_json=?,meeting_settings_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
      .bind(title,description,agenda,startsAt||null,endsAt||null,theme,coverImageUrl,JSON.stringify(requiredFields),settingsJson,meetingId).run();
    return json({updated:true,meetingId,settings:JSON.parse(settingsJson)});
  }
  if(action==='delete'){
    if(!adminRoles.includes(user.role))return error('Only administrators can permanently delete meetings.',403);
    await env.DB.prepare('DELETE FROM navstar_meetings WHERE id=?').bind(meetingId).run();
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'meeting_deleted','navstar_meeting',meetingId).run().catch(()=>undefined);
    return json({deleted:true,meetingId});
  }
  if(action==='end'||action==='cancel'){
    const status=action==='end'?'completed':'cancelled';
    await env.DB.prepare('UPDATE navstar_meetings SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status,meetingId).run();
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,action==='end'?'meeting_ended':'meeting_cancelled','navstar_meeting',meetingId).run().catch(()=>undefined);
    return json({updated:true,status});
  }
  return error('Unsupported meeting action.');
}
