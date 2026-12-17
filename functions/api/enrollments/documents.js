import { requireRole } from '../../_shared/auth.js';
import { error,isSameOrigin,json } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';
import { presignR2,storageConfig } from '../../_shared/storage.js';

const allowed = new Map([
  ['application/pdf','pdf'],['image/jpeg','jpg'],['image/png','png'],['image/webp','webp']
]);
const staffRoles=['admin','principal','admissions'];

export async function onRequestPost({request,env}) {
  if(!isSameOrigin(request)) return error('Cross-origin request rejected.',403);
  if(!env.DB || !env.NAVSTAR_STORAGE) return error('Secure application document storage is not configured.',503);
  if(await rateLimited(env.DB,request,'public-enrollment-document-upload',{maximum:12,minutes:30})) return error('Too many document uploads. Wait and try again.',429);
  let form;
  try { form=await request.formData(); } catch { return error('Choose a valid document to upload.',400); }
  const file=form.get('file');
  const kind=String(form.get('kind')||'document');
  if(!file || typeof file.arrayBuffer!=='function' || !Number.isFinite(file.size)) return error('Choose a document before uploading.',400);
  if(!['identity','passport-photo','education'].includes(kind)) return error('Unsupported application document type.',400);
  if(file.size<1 || file.size>10*1024*1024) return error('Each application document must be smaller than 10 MB.',400);
  const mime=String(file.type||'').toLowerCase();
  const extension=allowed.get(mime);
  if(!extension) return error('Upload a PDF, JPEG, PNG or WebP document.',400);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const starts=(...signature)=>signature.every((value,index)=>bytes[index]===value);
  const valid=mime==='application/pdf'?starts(0x25,0x50,0x44,0x46,0x2D)
    :mime==='image/jpeg'?starts(0xFF,0xD8,0xFF)
    :mime==='image/png'?starts(0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A)
    :starts(0x52,0x49,0x46,0x46)&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if(!valid) return error('The selected file content does not match its file type.',400);
  try {
    storageConfig(env);
    const id=crypto.randomUUID();
    const safeName=String(file.name||'document').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);
    const objectKey='applications/public/'+id+'.'+extension;
    await env.NAVSTAR_STORAGE.put(objectKey,bytes,{httpMetadata:{contentType:mime,cacheControl:'private, no-store'},customMetadata:{kind,originalName:safeName}});
    return json({uploaded:true,documentKey:objectKey,fileName:safeName,mimeType:mime,sizeBytes:file.size},201);
  } catch(cause) {
    console.error('Public enrollment document upload failed:',String(cause?.stack||cause));
    return error(cause instanceof Error?cause.message:'The document could not be stored securely.',503);
  }
}

export async function onRequestGet({request,env}) {
  if(!env.DB || !env.NAVSTAR_STORAGE) return error('Secure application document storage is not configured.',503);
  const access=await requireRole(request,env,staffRoles);
  if(access.response) return access.response;
  const key=new URL(request.url).searchParams.get('key')||'';
  if(!/^applications\/public\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/i.test(key)) return error('Application document not found.',404);
  const object=await env.NAVSTAR_STORAGE.head(key);
  if(!object) return error('Application document not found.',404);
  try {
    const downloadUrl=await presignR2(env,'GET',key,180);
    return json({downloadUrl,expiresIn:180});
  } catch(cause) {
    return error(cause instanceof Error?cause.message:'A secure document link could not be generated.',503);
  }
}
