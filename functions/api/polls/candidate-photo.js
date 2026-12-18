import { getSession } from '../../_shared/auth.js';
import { getCustomerSession } from '../../_shared/customer-auth.js';
import { error,isSameOrigin,json,uuid } from '../../_shared/http.js';
import { validateUploadInput,getStorageSettings } from '../../_shared/storage.js';

const imageTypes=new Set(['image/jpeg','image/png','image/webp','image/avif']);
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!env.NAVSTAR_STORAGE)return error('Candidate photo storage is not configured.',503);
 const user=await getSession(request,env),customer=await getCustomerSession(request,env);if(!user&&!customer)return error('Sign in to your Navstar account before uploading candidate photographs.',401);
 let form;try{form=await request.formData()}catch{return error('Choose a valid image file.',400)}
 const file=form.get('file');
 if(!(file instanceof File)||!imageTypes.has(file.type)||file.size<1||file.size>5*1024*1024)return error('Choose a JPEG, PNG, WebP or AVIF image up to 5 MB.',400);
 let meta;try{meta=validateUploadInput({module:'customer-uploads',fileName:file.name,mimeType:file.type,size:file.size,settings:await getStorageSettings(env.DB)});}catch(cause){return error(cause.message||'Image storage is unavailable.',503)}
 const id=uuid(),key='poll-candidate-photos/'+id+'.'+meta.extension;
 try{
  await env.NAVSTAR_STORAGE.put(key,file.stream(),{httpMetadata:{contentType:file.type,cacheControl:'public, max-age=3600'}});
  const verified=await env.NAVSTAR_STORAGE.head(key);
  if(!verified||Number(verified.size)!==file.size||String(verified.httpMetadata?.contentType||'').toLowerCase()!==file.type)throw new Error('The uploaded photograph could not be verified in Navstar storage.');
  const bucketName=String(env.R2_BUCKET_NAME||'navstar-digital-hub-storage');
  await env.DB.prepare(`INSERT INTO stored_files(id,original_name,object_key,extension,mime_type,size_bytes,storage_provider,storage_bucket,module,record_id,owner_id,uploaded_by,uploader_kind,uploader_ref,visibility,status,description,etag,checksum_sha256) VALUES(?,?,?,?,?,?,'cloudflare-r2',?,?,?,?,?,?,?,'public','active',?,?,NULL)`)
   .bind(id,file.name,key,meta.extension,file.type,verified.size,bucketName,'customer-uploads',id,user?.id||null,user?.id||null,user?'user':'customer',user?.id||customer.id,'Candidate photograph',verified.etag||null).run();
  return json({uploaded:true,fileId:id,imageUrl:'/api/polls/candidate-photo/'+id},201);
 }catch(cause){await env.NAVSTAR_STORAGE.delete(key).catch(()=>{});console.error('Candidate photo upload failed:',String(cause?.stack||cause));return error('The candidate photograph could not be saved. Please try again.',500)}
}
