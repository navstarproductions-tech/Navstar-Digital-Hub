import { getSession } from '../../_shared/auth.js';
import { error,isSameOrigin,json,uuid } from '../../_shared/http.js';
import { storageConfig,validateUploadInput,verifyR2Object,getStorageSettings } from '../../_shared/storage.js';

const imageTypes=new Set(['image/jpeg','image/png','image/webp','image/avif']);
const isManager=user=>!!user&&['admin','principal'].includes(user.role);

const publicDefaults={portalName:'Navstar Polls',tagline:'Elections · Polls · Results',description:'A modern space for public elections, community polls and transparent results. Open a shared election directly, explore other published contests and view results without creating an account.',websiteUrl:'https://navstardigitalhub.co.ke',contactEmail:'navstardigitalhub@gmail.com',contactPhone:'0797 688576 / 0706 637 485'};
const publicKeys={portalName:'portal_name',tagline:'portal_tagline',description:'portal_description',websiteUrl:'website_url',contactEmail:'contact_email',contactPhone:'contact_phone'};
const safeText=(value,max)=>String(value??'').trim().slice(0,max);
async function readBranding(db){
 const rows=await db.prepare("SELECT setting_key,setting_value FROM institution_poll_settings WHERE setting_key IN ('logo_file_id','portal_name','portal_tagline','portal_description','website_url','contact_email','contact_phone')").all();
 const values=Object.fromEntries((rows.results||[]).map(row=>[row.setting_key,row.setting_value]));
 return {logoUrl:values.logo_file_id?'/api/polls/branding/logo?v='+encodeURIComponent(values.logo_file_id):'',settings:Object.fromEntries(Object.entries(publicKeys).map(([key,dbKey])=>[key,values[dbKey]||publicDefaults[key]]))};
}
export async function onRequestGet({env}){
 if(!env.DB)return error('Poll branding is not configured.',503);
 const missingStorageConfig=[];if(!env.NAVSTAR_STORAGE)missingStorageConfig.push('NAVSTAR_STORAGE');if(!env.R2_ACCOUNT_ID)missingStorageConfig.push('R2_ACCOUNT_ID');if(!env.R2_ACCESS_KEY_ID)missingStorageConfig.push('R2_ACCESS_KEY_ID');if(!env.R2_SECRET_ACCESS_KEY)missingStorageConfig.push('R2_SECRET_ACCESS_KEY');
 return json({...await readBranding(env.DB),storageReady:missingStorageConfig.length===0,missingStorageConfig});
}
export async function onRequestPut({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Poll settings database is not configured.',503);
 const user=await getSession(request,env);if(!isManager(user))return error('Only an authorised administrator can edit Polls portal details.',403);
 let body;try{body=await request.json()}catch{return error('Enter valid portal details.',400)}
 const settings={
  portalName:safeText(body.portalName,80),
  tagline:safeText(body.tagline,140),
  description:safeText(body.description,500),
  websiteUrl:safeText(body.websiteUrl,240),
  contactEmail:safeText(body.contactEmail,160),
  contactPhone:safeText(body.contactPhone,100)
 };
 if(!settings.portalName||!settings.tagline||!settings.description)return error('Portal name, tagline and description are required.',400);
 try{const u=new URL(settings.websiteUrl);if(!['https:','http:'].includes(u.protocol))throw new Error()}catch{return error('Enter a valid website URL beginning with https://.',400)}
 if(settings.contactEmail&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(settings.contactEmail))return error('Enter a valid contact email address.',400);
 const statements=Object.entries(settings).map(([key,value])=>env.DB.prepare('INSERT INTO institution_poll_settings(setting_key,setting_value,updated_by,updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP').bind(publicKeys[key],value,user.id));
 await env.DB.batch(statements);
 return json({saved:true,...await readBranding(env.DB)});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!env.NAVSTAR_STORAGE)return error('Poll logo storage is not configured.',503);
 const user=await getSession(request,env);
 if(!isManager(user))return error('Only an authorised administrator can change the Polls logo.',403);
 let form;try{form=await request.formData()}catch{return error('Choose a valid image file.',400)}
 const file=form.get('file');
 if(!(file instanceof File)||!imageTypes.has(file.type)||file.size<1||file.size>5*1024*1024)return error('Choose a JPEG, PNG, WebP or AVIF logo up to 5 MB.',400);
 let meta,config;try{meta=validateUploadInput({module:'customer-uploads',fileName:file.name,mimeType:file.type,size:file.size,settings:await getStorageSettings(env.DB)});config=storageConfig(env)}catch(cause){return error(cause.message||'Image storage is unavailable.',503)}
 const id=uuid(),key='poll-branding/'+id+'.'+meta.extension;
 try{
  await env.NAVSTAR_STORAGE.put(key,file.stream(),{httpMetadata:{contentType:file.type,cacheControl:'public, max-age=3600'}});
  const verified=await verifyR2Object(env,key,{sizeBytes:file.size,mimeType:file.type});
  await env.DB.prepare("INSERT INTO stored_files(id,original_name,object_key,extension,mime_type,size_bytes,storage_provider,storage_bucket,module,record_id,owner_id,uploaded_by,visibility,status,description,etag,checksum_sha256) VALUES(?,?,?,?,?,?,'cloudflare-r2',?,?,?,?,?,'public','active','Poll brand logo',?,NULL)")
   .bind(id,file.name,key,meta.extension,file.type,verified.sizeBytes,config.bucketName,'customer-uploads',id,user.id,user.id,verified.etag).run();
  await env.DB.prepare("INSERT INTO institution_poll_settings(setting_key,setting_value,updated_by,updated_at) VALUES('logo_file_id',?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").bind(id,user.id).run();
  return json({uploaded:true,logoUrl:'/api/polls/branding/logo?v='+encodeURIComponent(id)},201);
 }catch(cause){await env.NAVSTAR_STORAGE.delete(key).catch(()=>{});console.error('Poll logo upload failed:',String(cause?.stack||cause));return error('The Polls logo could not be saved. Please try again.',500)}
}
