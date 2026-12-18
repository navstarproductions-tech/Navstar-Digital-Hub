import { getSession } from '../../_shared/auth.js';
import { error,isSameOrigin,json,uuid } from '../../_shared/http.js';
import { storageConfig,validateUploadInput,verifyR2Object,getStorageSettings } from '../../_shared/storage.js';

const imageTypes=new Set(['image/jpeg','image/png','image/webp','image/avif']);
const isManager=user=>!!user&&['admin','principal'].includes(user.role);

export async function onRequestGet({env}){
 if(!env.DB)return error('Poll branding is not configured.',503);
 const row=await env.DB.prepare("SELECT setting_value FROM institution_poll_settings WHERE setting_key='logo_file_id'").first();
 return json({logoUrl:row?.setting_value?'/api/polls/branding/logo?v='+encodeURIComponent(row.setting_value):''});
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
  await env.DB.prepare("INSERT INTO stored_files(id,original_name,object_key,extension,mime_type,size_bytes,storage_provider,storage_bucket,module,record_id,owner_id,uploaded_by,visibility,status,description,etag,checksum_sha256) VALUES(?,?,?,?,?,?,'cloudflare-r2',?,?,?,?,?,'public','active','Poll brand logo',?,?,NULL)")
   .bind(id,file.name,key,meta.extension,file.type,verified.sizeBytes,config.bucketName,'customer-uploads',id,user.id,user.id,verified.etag).run();
  await env.DB.prepare("INSERT INTO institution_poll_settings(setting_key,setting_value,updated_by,updated_at) VALUES('logo_file_id',?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").bind(id,user.id).run();
  return json({uploaded:true,logoUrl:'/api/polls/branding/logo?v='+encodeURIComponent(id)},201);
 }catch(cause){await env.NAVSTAR_STORAGE.delete(key).catch(()=>{});console.error('Poll logo upload failed:',String(cause?.stack||cause));return error('The Polls logo could not be saved. Please try again.',500)}
}
