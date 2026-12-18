export async function onRequestGet({request,env}){
 if(!env.DB||!env.NAVSTAR_STORAGE)return new Response('Logo storage unavailable.',{status:503});
 const row=await env.DB.prepare("SELECT f.object_key,f.mime_type FROM institution_poll_settings s JOIN stored_files f ON f.id=s.setting_value WHERE s.setting_key='logo_file_id' AND f.description='Poll brand logo' AND f.status='active'").first();
 if(!row)return new Response('Logo not found.',{status:404});
 const object=await env.NAVSTAR_STORAGE.get(row.object_key);if(!object)return new Response('Logo not found.',{status:404});
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set('Content-Type',row.mime_type);headers.set('Cache-Control','public, max-age=3600');headers.set('X-Content-Type-Options','nosniff');
 return new Response(object.body,{headers});
}
