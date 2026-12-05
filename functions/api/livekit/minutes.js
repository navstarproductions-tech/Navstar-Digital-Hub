import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

async function meetingAccess(env,request,user,meetingId,hostKey){
 const universal=await env.DB.prepare('SELECT id,title,created_by,status,is_public,public_host_id,host_key_salt,host_key_hash FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 if(universal){
  const customerHost=Number(universal.is_public)===1?await getCustomerMeetingHost(request,env):null;
  const publicHost=Boolean(customerHost&&customerHost.id===universal.public_host_id)||(Number(universal.is_public)===1&&Boolean(hostKey)&&await verifyPassword(hostKey,universal.host_key_salt,universal.host_key_hash));
  if(!publicHost&&!(user&&(user.role==='admin'||user.role==='principal'||universal.created_by===user.id)))return {error:error('Only the meeting host or an authorised Navstar manager can manage AI minutes.',403)};
  return {meeting:universal,universal:true,user,publicHost:Boolean(publicHost)};
 }
 const legacy=await env.DB.prepare('SELECT id,title,created_by,status FROM course_live_classes WHERE id=?').bind(meetingId).first();
 if(!legacy)return {error:error('Meeting not found.',404)};
 if(!(user&&(user.role==='admin'||user.role==='principal'||legacy.created_by===user.id)))return {error:error('Only the meeting organiser or an administrator can manage AI minutes.',403)};
 return {meeting:legacy,universal:false,user,publicHost:false};
}
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Meeting minutes are unavailable.',503);
 const user=await getSession(request,env),url=new URL(request.url),id=safeString(url.searchParams.get('meetingId'),80),hostKey=safeString(request.headers.get('x-navstar-host-key'),120);
 if(!id)return error('Meeting ID is required.');
 const access=await meetingAccess(env,request,user,id,hostKey);if(access.error)return access.error;
 const table=access.universal?'navstar_meeting_minutes':'meeting_minutes',transcriptTable=access.universal?'navstar_meeting_transcript_segments':'meeting_transcript_segments';
 const minutes=await env.DB.prepare('SELECT minutes_text,generated_at FROM '+table+' WHERE meeting_id=?').bind(id).first();
 const transcript=await env.DB.prepare('SELECT COUNT(*) AS segments,COALESCE(SUM(length(transcript_text)),0) AS characters FROM '+transcriptTable+' WHERE meeting_id=?').bind(id).first();
 return json({minutes:minutes?.minutes_text||'',generatedAt:minutes?.generated_at||null,transcriptSegments:Number(transcript?.segments||0),transcriptCharacters:Number(transcript?.characters||0)});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!env.AI)return error('AI minutes generation is not configured.',503);
 const user=await getSession(request,env);let body;try{body=await readJson(request,2048)}catch{return error('Invalid minutes request.');}
 const id=safeString(body.meetingId,80),hostKey=safeString(body.hostKey,120);if(!id)return error('Meeting ID is required.');
 const access=await meetingAccess(env,request,user,id,hostKey);if(access.error)return access.error;
 const transcriptTable=access.universal?'navstar_meeting_transcript_segments':'meeting_transcript_segments';
 const rows=await env.DB.prepare('SELECT speaker_name,transcript_text,created_at FROM '+transcriptTable+' WHERE meeting_id=? ORDER BY created_at,id LIMIT 500').bind(id).all();
 const transcript=(rows.results||[]).map(row=>'['+row.created_at+'] '+row.speaker_name+': '+row.transcript_text).join('\n').slice(0,80000);
 if(transcript.trim().length<40)return error('There is not enough meeting transcription yet. Start AI minutes capture during the meeting and try again.',409);
 const prompt='Create clear, professional meeting minutes for Navstar Digital Hub from the transcript below. Use these headings: Meeting details, Attendance (only names explicitly stated), Agenda and discussion, Key decisions, Action items (owner and due date only when stated; otherwise mark Not specified), Risks or matters pending, Next steps. Do not invent facts, decisions, attendees, dates or action owners. Mark unclear items for organiser review. Return readable Markdown. Meeting title: '+access.meeting.title+'\n\nTRANSCRIPT:\n'+transcript;
 const result=await env.AI.run('@cf/zai-org/glm-4.7-flash',{messages:[{role:'system',content:'You are a precise professional meeting secretary. Never invent details absent from the source transcript.'},{role:'user',content:prompt}]});
 const minutesText=String(result?.response||result?.output_text||result?.text||'').trim();
 if(minutesText.length<40)return error('The AI minutes service returned an incomplete result. Try again.',502);
 const table=access.universal?'navstar_meeting_minutes':'meeting_minutes',generatedBy=user?.id||'navstar-public-meeting-host';
 await env.DB.prepare('INSERT INTO '+table+'(id,meeting_id,minutes_text,generated_by) VALUES(?,?,?,?) ON CONFLICT(meeting_id) DO UPDATE SET minutes_text=excluded.minutes_text,generated_by=excluded.generated_by,generated_at=CURRENT_TIMESTAMP').bind(uuid(),id,minutesText,generatedBy).run();
 if(user)await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),user.id,'meeting_minutes_generated',access.universal?'navstar_meeting':'course_live_class',id).run().catch(()=>undefined);
 return json({minutes:minutesText,generatedAt:new Date().toISOString()});
}
