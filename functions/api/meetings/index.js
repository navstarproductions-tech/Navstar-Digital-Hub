import { getSession, hashPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';

const adminRoles = ['admin', 'principal'];
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[n % 56]).join('');

async function allowed(db, role, column) {
  const row = await db.prepare('SELECT can_create,can_join FROM navstar_meeting_role_permissions WHERE role=?').bind(role).first().catch(() => null);
  return row ? Number(row[column]) === 1 : true;
}

export async function onRequestGet({request,env}) {
  if (!env.DB) return error('Meetings database is unavailable.',503);
  const user = await getSession(request,env);
  if (!user) return error('Sign in to access Navstar Meetings.',401);
  if (user.mustChangePassword) return error('Change your temporary password before using Meetings.',403);
  if (!await allowed(env.DB,user.role,'can_join')) return error('Your account is not currently allowed to join meetings.',403);
  const rows = await env.DB.prepare(`
    SELECT DISTINCT m.id,m.title,m.description,m.room_name,m.starts_at,m.ends_at,m.status,m.access_type,m.created_by,m.created_at,
      owner.name AS organiser_name,
      CASE WHEN m.created_by=? THEN 1 ELSE 0 END AS is_organiser,
      CASE WHEN m.created_by=? OR ?=1 THEN 1 ELSE 0 END AS can_manage,
      CASE WHEN i.id IS NOT NULL THEN 1 ELSE 0 END AS is_invited
    FROM navstar_meetings m
    JOIN users owner ON owner.id=m.created_by
    LEFT JOIN navstar_meeting_invitations i ON i.meeting_id=m.id AND lower(i.email)=lower(?)
    WHERE (?=1 OR m.created_by=? OR i.id IS NOT NULL)
    ORDER BY CASE WHEN m.status IN ('cancelled','completed') THEN 1 ELSE 0 END,m.starts_at IS NULL,m.starts_at DESC,m.created_at DESC
    LIMIT 200
  `).bind(user.id,user.id,adminRoles.includes(user.role)?1:0,user.email,adminRoles.includes(user.role)?1:0,user.id).all();
  let rolePermissions=[];
  if(adminRoles.includes(user.role)){
    const roles=await env.DB.prepare(`SELECT DISTINCT COALESCE(p.portal_role,u.role) AS role FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE u.status='active' AND COALESCE(p.portal_role,u.role) IS NOT NULL UNION SELECT role FROM navstar_meeting_role_permissions ORDER BY role`).all();
    const saved=await env.DB.prepare('SELECT role,can_create,can_join FROM navstar_meeting_role_permissions').all();
    const byRole=new Map((saved.results||[]).map(x=>[x.role,x]));
    rolePermissions=(roles.results||[]).map(x=>({role:x.role,canCreate:byRole.has(x.role)?Number(byRole.get(x.role).can_create)===1:true,canJoin:byRole.has(x.role)?Number(byRole.get(x.role).can_join)===1:true}));
  }
  return json({meetings:rows.results||[],role:user.role,canCreate:await allowed(env.DB,user.role,'can_create'),rolePermissions});
}

export async function onRequestPost({request,env}) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.',403);
  if (!env.DB) return error('Meetings database is unavailable.',503);
  const user = await getSession(request,env);
  if (!user) return error('Sign in to manage meetings.',401);
  if (user.mustChangePassword) return error('Change your temporary password before using Meetings.',403);
  let body; try { body=await readJson(request,12000); } catch { return error('Invalid meeting request.'); }
  const action=safeString(body.action,30)||'create';
  if (action==='create') {
    if (!await allowed(env.DB,user.role,'can_create')) return error('Your account is not currently allowed to create meetings.',403);
    const title=safeString(body.title,140),description=safeString(body.description,3000);
    const startsAt=safeString(body.startsAt,40),endsAt=safeString(body.endsAt,40);
    const accessType=body.accessType==='invite'?'invite':'link';
    if (title.length<3) return error('Enter a meeting title of at least 3 characters.');
    if (startsAt&&!datePattern.test(startsAt)) return error('Enter a valid meeting start date and time.');
    if (endsAt&&!datePattern.test(endsAt)) return error('Enter a valid meeting end date and time.');
    if (startsAt&&endsAt&&Date.parse(endsAt)<=Date.parse(startsAt)) return error('Meeting end time must be later than its start time.');
    const inviteEmails=[...new Set(String(body.inviteEmails||'').replaceAll(String.fromCharCode(10),',').split(/[;,]/).map(x=>x.trim().toLowerCase()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)).filter(x=>x!==String(user.email||'').toLowerCase()))].slice(0,100);
    if(accessType==='invite'&&!inviteEmails.length)return error('Add at least one valid invitee email for an invitation-only meeting.');
    const suppliedPassword=safeString(body.joinPassword,100),password=suppliedPassword.length>=8?suppliedPassword:randomPassword();
    const passwordHash=await hashPassword(password),id=uuid(),roomName='navstar-'+id.replace(/[^a-zA-Z0-9-]/g,'').slice(0,60);
    await env.DB.prepare('INSERT INTO navstar_meetings(id,title,description,room_name,starts_at,ends_at,access_type,join_password_salt,join_password_hash,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(id,title,description,roomName,startsAt||null,endsAt||null,accessType,passwordHash.salt,passwordHash.hash,user.id).run();
    if(inviteEmails.length) await env.DB.batch(inviteEmails.map(email=>env.DB.prepare('INSERT OR IGNORE INTO navstar_meeting_invitations(id,meeting_id,email,invited_by) VALUES(?,?,?,?)').bind(uuid(),id,email,user.id)));
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'meeting_created','navstar_meeting',id).run().catch(()=>undefined);
    const meetingUrl=new URL('/meetings/'+encodeURIComponent(id),request.url).toString();
    return json({created:true,meeting:{id,title,description,room_name:roomName,starts_at:startsAt||null,ends_at:endsAt||null,status:'scheduled',access_type:accessType,organiser_name:user.name,is_organiser:1},meetingUrl,joinPassword:password,passwordGenerated:suppliedPassword.length<8,invitedCount:inviteEmails.length},201);
  }
  const meetingId=safeString(body.meetingId,80);
  if(!meetingId)return error('Meeting ID is required.');
  const meeting=await env.DB.prepare('SELECT id,created_by,status FROM navstar_meetings WHERE id=?').bind(meetingId).first();
  if(!meeting)return error('Meeting not found.',404);
  if(!(adminRoles.includes(user.role)||meeting.created_by===user.id))return error('Only the organiser or an administrator can manage this meeting.',403);
  if(action==='end'||action==='cancel'){
    const status=action==='end'?'completed':'cancelled';
    await env.DB.prepare('UPDATE navstar_meetings SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status,meetingId).run();
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,action==='end'?'meeting_ended':'meeting_cancelled','navstar_meeting',meetingId).run().catch(()=>undefined);
    return json({updated:true,status});
  }
  return error('Unsupported meeting action.');
}
