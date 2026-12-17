import { requireRole } from '../../_shared/auth.js';
import { error,isSameOrigin,json,readJson,safeString,uuid } from '../../_shared/http.js';
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);if(!env.DB)return error('Events are unavailable.',503);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 let body;try{body=await readJson(request,16000)}catch{return error('Invalid event details.');}
 const title=safeString(body.title,180),summary=safeString(body.summary,1000),bodyText=safeString(body.body,10000),venue=safeString(body.venue,250),starts=safeString(body.startsAt,40),ends=safeString(body.endsAt,40),audience=['public','student','staff'].includes(body.audience)?body.audience:'public';
 if(title.length<3||!starts||!Number.isFinite(Date.parse(starts)))return error('Enter an event title and valid start date.');
 if(ends&&(!Number.isFinite(Date.parse(ends))||Date.parse(ends)<Date.parse(starts)))return error('Event end must be after its start.');
 const id=uuid(),slug=title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90)+'-'+id.slice(0,6),status=body.publish?'published':'draft';
 await env.DB.prepare("INSERT INTO institution_posts(id,post_type,slug,title,summary,body,audience,venue,starts_at,ends_at,status,created_by,published_at) VALUES(?,'event',?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,slug,title,summary,bodyText,audience,venue,starts,ends||null,status,access.user.id,status==='published'?new Date().toISOString():null).run();
 return json({created:true,id,slug,status},201);
}
