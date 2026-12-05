import { safeString } from './http.js';
import { getCustomerSession } from './customer-auth.js';
import { hashPassword } from './auth.js';

const randomSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(48)),b=>b.toString(16).padStart(2,'0')).join('');
// Public meetings now use the same customer account as /account. This bridge preserves
// the existing public_host_id relationship so historical meeting ownership is retained.
export async function getCustomerMeetingHost(request,env){
 const customer=await getCustomerSession(request,env);
 if(!customer)return null;
 let host=await env.DB.prepare('SELECT id,name,email,phone FROM navstar_public_hosts WHERE lower(email)=lower(?)').bind(customer.email).first();
 if(!host){
  const id=crypto.randomUUID(),credentials=await hashPassword(randomSecret());
  await env.DB.prepare('INSERT INTO navstar_public_hosts(id,name,email,phone,password_salt,password_hash) VALUES(?,?,?,?,?,?)')
   .bind(id,customer.fullName,customer.email,customer.phone||null,credentials.salt,credentials.hash).run();
  host={id,name:customer.fullName,email:customer.email,phone:customer.phone||''};
 }else{
  await env.DB.prepare('UPDATE navstar_public_hosts SET name=?,phone=? WHERE id=?').bind(customer.fullName,customer.phone||null,host.id).run();
  host={...host,name:customer.fullName,phone:customer.phone||''};
 }
 return host;
}
