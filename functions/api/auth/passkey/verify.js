import { getSession,createSession } from '../../../_shared/auth.js';
import { error,isSameOrigin,json,readJson,safeString,uuid } from '../../../_shared/http.js';
import { b64u,unb64u,digest,parseClientData,parseRegistration,derToRaw } from '../../../_shared/webauthn.js';

export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Passkey service is not configured.',503);
 let body;try{body=await readJson(request,12000);}catch{return error('Invalid passkey verification request.');}
 const action=safeString(body.action,20),challengeId=safeString(body.challengeId,80),credential=body.credential||{};
 if(!challengeId||!credential||typeof credential!=='object')return error('Passkey response is incomplete.',400);
 const challengeRow=await env.DB.prepare('SELECT id,user_id,challenge,purpose,expires_at FROM webauthn_challenges WHERE id=?').bind(challengeId).first();
 if(!challengeRow||Date.parse(challengeRow.expires_at)<=Date.now())return error('Passkey request expired. Start again.',410);
 const origin=new URL(request.url).origin,rpId=new URL(request.url).hostname;
 try{
  if(action==='register'){
   const session=await getSession(request,env);if(!session)return error('Sign in before registering a passkey.',401);
   if(challengeRow.purpose!=='register'||(challengeRow.user_id!==session.id&&session.role!=='admin'))return error('Passkey registration is not authorised for this account.',403);
   const user=await env.DB.prepare("SELECT id,name,status FROM users WHERE id=? AND status='active'").bind(challengeRow.user_id).first();
   if(!user)return error('Account is not active.',403);
   const clientBytes=parseClientData(credential.response?.clientDataJSON,'webauthn.create',challengeRow.challenge,origin);
   const attestation=unb64u(credential.response?.attestationObject||'');
   const parsed=parseRegistration(attestation);
   const expectedRpHash=await digest(new TextEncoder().encode(rpId));
   if(b64u(parsed.authData.slice(0,32))!==b64u(expectedRpHash))return error('Passkey relying-party validation failed.',400);
   const credentialId=b64u(parsed.credentialId),rawId=safeString(credential.id,2048);
   if(rawId&&rawId!==credentialId)return error('Passkey credential identifiers do not match.',400);
   await crypto.subtle.importKey('jwk',parsed.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
   const transports=Array.isArray(credential.response?.transports)?credential.response.transports.filter(x=>['usb','nfc','ble','internal','hybrid','smart-card'].includes(x)):[]; 
   await env.DB.prepare('INSERT INTO webauthn_credentials(id,user_id,credential_id,public_key_jwk,sign_count,transports,device_name,created_by) VALUES(?,?,?,?,?,?,?,?)').bind(uuid(),user.id,credentialId,JSON.stringify(parsed.jwk),parsed.signCount,JSON.stringify(transports),safeString(body.deviceName,100)||'Passkey device',session.id).run();
   await env.DB.prepare('DELETE FROM webauthn_challenges WHERE id=?').bind(challengeId).run();
   await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),session.id,'webauthn_passkey_registered','user',user.id).run();
   return json({registered:true,deviceName:safeString(body.deviceName,100)||'Passkey device'});
  }
  if(action==='authenticate'){
   if(challengeRow.purpose!=='authenticate')return error('This passkey challenge cannot be used to sign in.',403);
   const credentialId=safeString(credential.id,2048)||b64u(unb64u(credential.rawId||''));if(credential.rawId&&b64u(unb64u(credential.rawId))!==credentialId)return error('Passkey credential identifiers do not match.',400);
   const saved=await env.DB.prepare('SELECT id,user_id,public_key_jwk,sign_count FROM webauthn_credentials WHERE user_id=? AND credential_id=?').bind(challengeRow.user_id,credentialId).first();
   if(!saved)return error('This passkey is not registered to the account.',403);
   const clientBytes=parseClientData(credential.response?.clientDataJSON,'webauthn.get',challengeRow.challenge,origin);
   const authData=unb64u(credential.response?.authenticatorData||'');
   if(authData.length<37)return error('Passkey authenticator response is incomplete.',400);
   const expectedRpHash=await digest(new TextEncoder().encode(rpId));
   if(b64u(authData.slice(0,32))!==b64u(expectedRpHash)||(authData[32]&0x01)===0||(authData[32]&0x04)===0)return error('Passkey origin or user-verification check failed.',403);
   const signature=derToRaw(unb64u(credential.response?.signature||''));
   const signedData=new Uint8Array(authData.length+32);signedData.set(authData);signedData.set(await digest(clientBytes),authData.length);
   const publicKey=await crypto.subtle.importKey('jwk',JSON.parse(saved.public_key_jwk),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
   const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,signature,signedData);
   if(!valid)return error('Passkey signature could not be verified.',401);
   const count=new DataView(authData.buffer,authData.byteOffset+33,4).getUint32(0);
   if(Number(saved.sign_count)>0&&count>0&&count<=Number(saved.sign_count))return error('Passkey counter did not advance. Use another registered device or contact the administrator.',401);
   await env.DB.batch([
    env.DB.prepare('UPDATE webauthn_credentials SET sign_count=?,last_used_at=CURRENT_TIMESTAMP WHERE id=?').bind(Math.max(count,Number(saved.sign_count)||0),saved.id),
    env.DB.prepare('DELETE FROM webauthn_challenges WHERE id=?').bind(challengeId)
   ]);
   const user=await env.DB.prepare("SELECT u.id,u.name,u.email,CASE WHEN u.role='student' THEN 'student' ELSE COALESCE(NULLIF(p.portal_role,''),u.role) END AS role,u.must_change_password AS mustChangePassword FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active'").bind(saved.user_id).first();
   if(!user)return error('Account is not active.',403);
   const cookie=await createSession(env,user.id,request);
   return json({authenticated:true,user:{id:user.id,name:user.name,email:user.email,role:user.role,mustChangePassword:Boolean(user.mustChangePassword)}},200,{'Set-Cookie':cookie});
  }
  return error('Choose register or authenticate.',400);
 }catch(cause){
  console.error('WebAuthn verification failed:',String(cause?.message||cause));
  await env.DB.prepare('DELETE FROM webauthn_challenges WHERE id=?').bind(challengeId).run().catch(()=>null);
  return error(cause instanceof Error?cause.message:'Passkey verification failed.',400);
 }
}
