import { getSession } from '../_shared/auth.js';
import { error,json,safeString } from '../_shared/http.js';
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Public content is not configured.',503);
 const type=safeString(new URL(request.url).searchParams.get('type'),10);
 if(!['news','event'].includes(type))return error('Choose news or event content.');
 const user=await getSession(request,env);
 const audiences=['public'];
 if(user?.role==='student')audiences.push('student');
 else if(user&&['admin','principal','tutor','finance','admissions'].includes(user.role))audiences.push('staff');
 const placeholders=audiences.map(()=>'?').join(',');
 const result=await env.DB.prepare("SELECT slug,title,summary,body,venue,starts_at AS startsAt,ends_at AS endsAt,published_at AS publishedAt,audience,(SELECT COUNT(*) FROM institution_event_ticket_types tt WHERE tt.event_id=institution_posts.id AND tt.status='active' AND (tt.sales_start IS NULL OR datetime(tt.sales_start)<=datetime('now')) AND (tt.sales_end IS NULL OR datetime(tt.sales_end)>=datetime('now'))) AS ticketTypesCount FROM institution_posts WHERE post_type=? AND status='published' AND audience IN ("+placeholders+") ORDER BY COALESCE(starts_at,published_at,created_at) DESC LIMIT 100").bind(type,...audiences).all();
 let posts=(result.results||[]).map(post=>({...post,source:'institution'}));
 if(type==='news'){
  const state=await env.DB.prepare("SELECT value FROM system_state WHERE key='admin-configuration'").first();
  let config={};try{config=JSON.parse(state?.value||'{}')}catch{}
  const news=config.news||{};
  const entries=String(news.newsItems||'').split(/\\r?\\n/).map(line=>line.split('|').map(part=>part.trim())).filter(parts=>parts.length>=3&&parts[1]);
  for(let i=0;i<entries.length;i++){
   const [date,title,summary,status,imageUrl='']=entries[i];
   if(!['published','active','live','approved'].includes(String(status||'').toLowerCase()))continue;
   posts.push({slug:'portal-news-'+i+'-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),title,summary,body:'',publishedAt:date||null,imageUrl:imageUrl||news.newsDefaultImage||null,source:'portal'});
  }
  const intake=config['academic-intakes']||{};
  const lines=String(intake.intakes||'').split(/\\r?\\n/).map(line=>line.split('|').map(part=>part.trim())).filter(parts=>parts.length>=3&&parts[0]);
  const partsDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const dateMap=Object.fromEntries(partsDate.map(part=>[part.type,part.value]));
  const today=dateMap.year+'-'+dateMap.month+'-'+dateMap.day;
  const active=lines.find(parts=>parts[1]&&parts[2]&&today>=parts[1]&&today<=parts[2]);
  const upcoming=lines.filter(parts=>parts[1]&&parts[1]>today).sort((x,y)=>x[1].localeCompare(y[1]))[0];
  const selected=active||upcoming;
  if(selected){
   const open=selected[1],close=selected[2];
   const fmt=value=>value?new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nairobi',day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00+03:00')):'';
   posts.push({slug:'intake-'+selected[0].toLowerCase().replace(/[^a-z0-9]+/g,'-'),title:selected[0]+' — '+(active?'Enrollment Now Open':'Upcoming Intake'),summary:active?'Applications are currently open. Apply before '+fmt(close)+'.':'Applications open on '+fmt(open)+'.',body:'Explore the available courses and submit your application through the Navstar admissions portal.',publishedAt:new Date().toISOString(),imageUrl:news.newsDefaultImage||null,source:'intake'});
  }
 }
 posts.sort((x,y)=>String(y.publishedAt||y.startsAt||'').localeCompare(String(x.publishedAt||x.startsAt||'')));
 return json({posts:posts.slice(0,100).map(post=>({...post,imageUrl:/gebeya/i.test(String(post.imageUrl||''))?'/Navstar_Official_Logo.jpg':post.imageUrl}))});
}
