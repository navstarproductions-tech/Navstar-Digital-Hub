import { hashPassword, sha256 } from '../../_shared/auth.js';
import { setCustomerSession } from '../../_shared/customer-auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';
import { passwordPolicyError } from '../../_shared/password-policy.js';
import { sendBrandedEmail } from '../../_shared/notifications.js';

const tokenValue=()=>{const bytes=crypto.getRandomValues(new Uint8Array(32));let raw='';for(const b of bytes)raw+=String.fromCharCode(b);return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Customer accounts are not configured.',503);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid password recovery request.');}
 const action=safeString(body.action,20);
 if(action==='request'){
  if(await rateLimited(env.DB,request,'customer-password-reset',{maximum:4,minutes:60}))return error('Too many password-reset requests. Please wait and try again.',429);
  const email=safeString(body.email,254).toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return error('Enter a valid email address.');
  const account=await env.DB.prepare("SELECT id,email,full_name FROM customer_accounts WHERE email=? COLLATE NOCASE AND status='active'").bind(email).first();
  if(account){
   if(!env.RESEND_API_KEY||!env.MAIL_FROM)return error('Password recovery email is not configured. Please contact Navstar support.',503);
   const token=tokenValue(),tokenHash=await sha256(token),expires=new Date(Date.now()+15*60*1000).toISOString();
   await env.DB.prepare('INSERT INTO customer_password_resets(id,customer_id,token_hash,expires_at) VALUES(?,?,?,?)').bind(uuid(),account.id,tokenHash,expires).run();
   const returnTo=String(body.returnTo||'');const safeReturnTo=returnTo.startsWith('/')&&!returnTo.startsWith('//')?returnTo:'';const resetUrl=new URL('/account?resetToken='+encodeURIComponent(token)+(safeReturnTo?'&returnTo='+encodeURIComponent(safeReturnTo):''),request.url).toString();
   const sent=await sendBrandedEmail(env,{email:account.email,subject:'Reset your Navstar account password',heading:'Password reset requested',preheader:'Your secure reset link expires in 15 minutes.',message:'Hello '+account.full_name+',\n\nA password reset was requested for your Navstar account. Use the secure link below to choose a new password. The link expires in 15 minutes and can be used once.\n\n'+resetUrl+'\n\nIf you did not request this, ignore this email.\n\nNavstar Digital Hub'});
   if(!sent.ok){await env.DB.prepare('DELETE FROM customer_password_resets WHERE token_hash=?').bind(tokenHash).run();return error('The password-reset email could not be delivered. Please try again later.',502);}
  }
  return json({sent:true,message:'If an active Navstar account exists for that email, a password-reset link has been sent. Check your inbox.'});
 }
 if(action==='complete'){
  const token=String(body.token||''),password=String(body.password??''),confirm=String(body.confirmPassword??'');
  if(token.length<32)return error('This password-reset link is invalid. Request a new one.');
  const policy=passwordPolicyError(password);if(policy)return error(policy);
  if(password!==confirm)return error('Your passwords do not match.');
  const tokenHash=await sha256(token);
  const reset=await env.DB.prepare("SELECT r.id,r.customer_id FROM customer_password_resets r JOIN customer_accounts c ON c.id=r.customer_id WHERE r.token_hash=? AND r.used_at IS NULL AND julianday(r.expires_at)>julianday('now') AND c.status='active'").bind(tokenHash).first();
  if(!reset){
   const used=await env.DB.prepare('SELECT id FROM customer_password_resets WHERE token_hash=? AND used_at IS NOT NULL').bind(tokenHash).first();
   return error(used?'This password-reset link has already been used. Request a new link if needed.':'This password-reset link has expired or is invalid. Request a new one.',403);
  }
  const credentials=await hashPassword(password);
  const changed=await env.DB.prepare("UPDATE customer_accounts SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'").bind(credentials.hash,credentials.salt,reset.customer_id).run();
  if(!Number(changed?.meta?.changes||0))return error('The account password could not be updated. Please request a new reset link.',409);
  await env.DB.prepare('UPDATE customer_password_resets SET used_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL').bind(reset.id).run();
  await env.DB.prepare('DELETE FROM customer_sessions WHERE customer_id=?').bind(reset.customer_id).run();
  const cookie=await setCustomerSession(env,reset.customer_id);
  const customer=await env.DB.prepare('SELECT id,full_name AS fullName,email,phone FROM customer_accounts WHERE id=?').bind(reset.customer_id).first();
  return json({recovered:true,customer},200,{'Set-Cookie':cookie});
 }
 return error('Unsupported password recovery action.');
}
