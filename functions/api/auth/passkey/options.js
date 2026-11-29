import { getSession } from '../../../_shared/auth.js';
import { error,isSameOrigin,json,readJson,safeString,uuid } from '../../../_shared/http.js';
import { b64u,digest,randomChallenge } from '../../../_shared/webauthn.js';

export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Passkey service is not configured.',503);
 let body;try{body=await readJson(request,4096);}catch{return error('Invalid passkey request.');}
 const action=safeString(body.action,20);
 if(action==='register'){
  const session=await getSession(request,env);if(!session)return error('Sign in before registering a passkey.',401);
  const targetId=safeString(body.userId,80)||session.id;
  if(targetId!==session.id&&session.role!=='admin')return error('Only an administrator can prepare a passkey for another account.',403);
  const user=await env.DB.prepare("SELECT id,name,email,role FROM users WHERE id=? AND status='active'").bind(targetId).first();
  if(!user)return error('Active account not found.',404);
  const challenge=randomChallenge(),challengeId=uuid(),expires=new Date(Date.now()+5*60*1000).toISOString();
  await env.DB.prepare("DELETE FROM webauthn_challenges WHERE user_id=? AND purpose='register'").bind(user.id).run();
  await env.DB.prepare('INSERT INTO webauthn_challenges(id,user_id,challenge,purpose,expires_at) VALUES(?,?,?,\'register\',?)').bind(challengeId,user.id,challenge,expires).run();
  const existing=await env.DB.prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id=?').bind(user.id).all();
  const rpId=new URL(request.url).hostname;
  return json({challengeId,options:{challenge,rp:{id:rpId,name:'Navstar Digital Hub'},user:{id:b64u(await digest(new TextEncoder().encode(user.id))),name:user.email,displayName:user.name},pubKeyCredParams:[{type:'public-key',alg:-7}],timeout:300000,attestation:'none',authenticatorSelection:{residentKey:'preferred',requireResidentKey:false,userVerification:'required'},excludeCredentials:(existing.results||[]).map(x=>({type:'public-key',id:x.credential_id}))}});
 }
 if(action==='authenticate'){
  const email=safeString(body.email,254).toLowerCase();if(!email.includes('@'))return error('Enter the email address registered to your account.',400);
  const user=await env.DB.prepare("SELECT u.id,u.name,u.email,CASE WHEN u.role='student' THEN 'student' ELSE COALESCE(NULLIF(p.portal_role,''),u.role) END AS role,u.must_change_password AS mustChangePassword FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE lower(trim(u.email))=? AND u.status='active' LIMIT 1").bind(email).first();
  if(!user)return error('No active Navstar account was found for that email.',404);
  const credentials=await env.DB.prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id=?').bind(user.id).all();
  if(!credentials.results?.length)return error('No passkey is registered for this account. Sign in with your password and register a passkey in your profile.',404);
  const challenge=randomChallenge(),challengeId=uuid(),expires=new Date(Date.now()+5*60*1000).toISOString();
  await env.DB.prepare("DELETE FROM webauthn_challenges WHERE user_id=? AND purpose='authenticate'").bind(user.id).run();
  await env.DB.prepare("INSERT INTO webauthn_challenges(id,user_id,challenge,purpose,expires_at) VALUES(?,?,?,'authenticate',?)").bind(challengeId,user.id,challenge,expires).run();
  return json({challengeId,user:{id:user.id,name:user.name,email:user.email,role:user.role,mustChangePassword:Boolean(user.mustChangePassword)},options:{challenge,rpId:new URL(request.url).hostname,timeout:300000,userVerification:'required',allowCredentials:credentials.results.map(x=>({type:'public-key',id:x.credential_id}))}});
 }
 return error('Choose register or authenticate.',400);
}
