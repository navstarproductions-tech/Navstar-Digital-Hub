import { getSession, requireRole } from '../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../_shared/http.js';
const parseOptions = value => { try { const v=JSON.parse(value||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } };
async function shapePoll(db,poll,user){
 const options=parseOptions(poll.options_json);
 const rows=await db.prepare('SELECT option_indexes, user_id FROM institution_poll_votes WHERE poll_id=?').bind(poll.id).all();
 const counts=options.map(()=>0); let voted=false;
 for(const row of rows.results||[]){ if(user?.id&&row.user_id===user.id)voted=true; for(const index of parseOptions(row.option_indexes)){if(Number.isInteger(index)&&index>=0&&index<counts.length)counts[index]++;} }
 const total=(rows.results||[]).length;
 const now=Date.now(); const open=poll.status==='open'&&(!poll.starts_at||Date.parse(poll.starts_at)<=now)&&(!poll.ends_at||Date.parse(poll.ends_at)>=now);
 return {id:poll.id,question:poll.question,description:poll.description,options,counts,total,percentages:counts.map(n=>total?Math.round(n/total*100):0),status:open?'open':poll.status==='open'?'closed':poll.status,voted,allowMultiple:!!poll.allow_multiple,anonymous:!!poll.anonymous,startsAt:poll.starts_at,endsAt:poll.ends_at,createdAt:poll.created_at};
}
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Polls are not configured.',503);
 const user=await getSession(request,env);
 const canManage=!!user&&['admin','principal'].includes(user.role);
 const rows=await env.DB.prepare(canManage?"SELECT * FROM institution_polls WHERE status IN ('pending','draft','open','closed') ORDER BY created_at DESC LIMIT 100":"SELECT * FROM institution_polls WHERE status IN ('open','closed') ORDER BY created_at DESC LIMIT 100").all();
 const polls=[]; for(const p of rows.results||[]){if(p.status==='pending'&&!canManage)continue;if(p.audience==='student'&&user?.role!=='student')continue;if(p.audience==='staff'&&(!user||!['admin','principal','tutor','finance','admissions'].includes(user.role)))continue;polls.push(await shapePoll(env.DB,p,user));}
 return json({polls,canManage});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Polls are not configured.',503);
 const user=await getSession(request,env);
 let body;try{body=await readJson(request,12000)}catch{return error('Invalid poll request.');}
 if(body.action==='vote'){
  if(!user)return error('Sign in to vote. Anyone can submit a poll for review.',401);
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(safeString(body.pollId,80)).first();
  if(!poll)return error('Poll not found.',404);
  if(poll.status!=='open'||(poll.starts_at&&Date.parse(poll.starts_at)>Date.now())||(poll.ends_at&&Date.parse(poll.ends_at)<Date.now()))return error('This poll is closed.');
  if(poll.audience==='student'&&user.role!=='student')return error('This poll is for students.',403);
  if(poll.audience==='staff'&&!['admin','principal','tutor','finance','admissions'].includes(user.role))return error('This poll is for staff.',403);
  const options=parseOptions(poll.options_json),selected=Array.isArray(body.options)?[...new Set(body.options.map(Number))]:[];
  if(!selected.length||selected.some(i=>!Number.isInteger(i)||i<0||i>=options.length)||(!poll.allow_multiple&&selected.length!==1))return error('Select a valid poll option.');
  try{await env.DB.prepare('INSERT INTO institution_poll_votes(id,poll_id,user_id,option_indexes) VALUES(?,?,?,?)').bind(uuid(),poll.id,user.id,JSON.stringify(selected)).run();}
  catch{return error('You have already voted in this poll.',409);}
  return json({saved:true,poll:await shapePoll(env.DB,poll,user)});
 }
 // Public visitors may submit a poll. It remains pending until an administrator approves it.
 const question=safeString(body.question,300),description=safeString(body.description,2000),options=Array.isArray(body.options)?body.options.map(v=>safeString(v,120)).filter(Boolean):[],audience=['public','student','staff'].includes(body.audience)?body.audience:'public';
 if(question.length<5||options.length<2||options.length>10||new Set(options.map(x=>x.toLowerCase())).size!==options.length)return error('Enter a question and 2–10 unique options.');
 const starts=body.startsAt?safeString(body.startsAt,40):null,ends=body.endsAt?safeString(body.endsAt,40):null;
 if(starts&&!Number.isFinite(Date.parse(starts)))return error('Invalid poll start date.');if(ends&&(!Number.isFinite(Date.parse(ends))||(starts&&Date.parse(ends)<=Date.parse(starts))))return error('Poll end must follow its start.');
 const id=uuid(),status=user&&['admin','principal'].includes(user.role)?(body.publish?'open':'draft'):'pending';
 await env.DB.prepare('INSERT INTO institution_polls(id,question,description,options_json,audience,allow_multiple,anonymous,status,starts_at,ends_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,question,description,JSON.stringify(options),audience,body.allowMultiple?1:0,body.anonymous?1:0,status,starts,ends,user?.id||null).run();
 return json({created:true,id},201);
}
export async function onRequestPatch({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 const access=await requireRole(request,env,['admin','principal']);if(access.response)return access.response;
 let body;try{body=await readJson(request,2048)}catch{return error('Invalid poll update.');}
 const id=safeString(body.id,80),status=safeString(body.status,20);if(!id||!['open','closed','draft'].includes(status))return error('Invalid poll status.');
 const result=await env.DB.prepare('UPDATE institution_polls SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status,id).run();if(!result.meta?.changes)return error('Poll not found.',404);return json({saved:true});
}
export async function onRequestDelete({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 const id=safeString(new URL(request.url).searchParams.get('id'),80);if(!id)return error('Poll ID is required.');await env.DB.prepare('DELETE FROM institution_polls WHERE id=?').bind(id).run();return json({deleted:true});
}
