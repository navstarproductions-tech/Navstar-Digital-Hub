import { error } from '../../../_shared/http.js';
export async function onRequestGet({env,params}){
 if(!env.DB||!env.NAVSTAR_STORAGE)return error('Candidate photo storage is unavailable.',503);
 const row=await env.DB.prepare("SELECT object_key,mime_type FROM stored_files WHERE id=? AND module='customer-uploads' AND description='Candidate photograph' AND visibility='public' AND status='active'").bind(params.id).first();
 if(!row)return error('Candidate photograph not found.',404);
 const object=await env.NAVSTAR_STORAGE.get(row.object_key);if(!object)return error('Candidate photograph not found.',404);
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set('Content-Type',row.mime_type);headers.set('Cache-Control','public, max-age=3600');headers.set('X-Content-Type-Options','nosniff');
 return new Response(object.body,{headers});
}
