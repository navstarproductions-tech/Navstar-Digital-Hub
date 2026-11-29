import { requireRole } from '../../../_shared/auth.js';
import { error,isSameOrigin,json,readJson,safeString,uuid } from '../../../_shared/http.js';

export async function onRequestGet({request,env}){
 if(!env.DB)return error('Passkey service is not configured.',503);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 const rows=await env.DB.prepare(`SELECT u.id,u.name,u.email,u.role,u.status,COUNT(w.id) AS passkey_count,MAX(w.last_used_at) AS last_used_at,MAX(w.created_at) AS registered_at
  FROM users u LEFT JOIN webauthn_credentials w ON w.user_id=u.id
  GROUP BY u.id,u.name,u.email,u.role,u.status ORDER BY u.role,u.name`).all();
 return json({users:rows.results||[]});
}
export async function onRequestDelete({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Passkey service is not configured.',503);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 let body;try{body=await readJson(request,4096);}catch{return error('Select an account to reset.');}
 const userId=safeString(body.userId,80);if(!userId)return error('User ID is required.');
 const target=await env.DB.prepare('SELECT id,name FROM users WHERE id=?').bind(userId).first();if(!target)return error('Account not found.',404);
 const result=await env.DB.prepare('DELETE FROM webauthn_credentials WHERE user_id=?').bind(userId).run();
 await env.DB.batch([
  env.DB.prepare('DELETE FROM webauthn_challenges WHERE user_id=?').bind(userId),
  env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),access.user.id,'webauthn_passkeys_reset','user',userId)
 ]);
 return json({reset:true,deleted:Number(result.meta?.changes||0),userName:target.name});
}
