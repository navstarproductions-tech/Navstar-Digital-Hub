import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, uuid } from '../../_shared/http.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!env.AI)return error('Meeting transcription is not configured. Enable the Cloudflare Workers AI binding.',503);
 const user=await getSession(request,env);
 const length=Number(request.headers.get('Content-Length')||0);if(length>3*1024*1024)return error('Audio segment is too large. Keep segments below 3 MB.',413);
 let form;try{form=await request.formData()}catch{return error('Upload a valid temporary audio segment.');}
 const meetingId=String(form.get('meetingId')||'').slice(0,80),audio=form.get('audio'),hostKey=String(form.get('hostKey')||'').slice(0,120);
 if(!meetingId||!(audio instanceof File)||!audio.type.startsWith('audio/')||audio.size<1||audio.size>2.5*1024*1024)return error('Choose a valid audio segment smaller than 2.5 MB.');
 const universal=await env.DB.prepare('SELECT id,created_by,status,is_public,public_host_id,host_key_salt,host_key_hash FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 let table='meeting_transcript_segments',speaker='Meeting audio';
 if(universal){
  const customerHost=Number(universal.is_public)===1?await getCustomerMeetingHost(request,env):null;
  const publicHost=Boolean(customerHost&&customerHost.id===universal.public_host_id)||(Number(universal.is_public)===1&&Boolean(hostKey)&&await verifyPassword(hostKey,universal.host_key_salt,universal.host_key_hash));
  if(!publicHost&&!(user&&(user.role==='admin'||user.role==='principal'||universal.created_by===user.id)))return error('Only the meeting host or an administrator can process meeting audio.',403);
  if(universal.status==='cancelled'||universal.status==='completed')return error('This meeting is closed.',410);
  table='navstar_meeting_transcript_segments';
 }else{
  const meeting=await env.DB.prepare('SELECT id,created_by,status FROM course_live_classes WHERE id=?').bind(meetingId).first();
  if(!meeting)return error('Meeting not found.',404);
  if(!(user&&(user.role==='admin'||user.role==='principal'||meeting.created_by===user.id)))return error('Only the meeting organiser or an administrator can process meeting audio.',403);
  if(meeting.status==='cancelled'||meeting.status==='completed')return error('This meeting is closed.',410);
 }
 const bytes=new Uint8Array(await audio.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 const result=await env.AI.run('@cf/openai/whisper-large-v3-turbo',{audio:btoa(binary),task:'transcribe'});
 const transcript=String(result?.text||'').trim().slice(0,12000);
 if(transcript)await env.DB.prepare('INSERT INTO '+table+'(id,meeting_id,speaker_name,transcript_text) VALUES(?,?,?,?)').bind(uuid(),meetingId,speaker,transcript).run();
 return json({transcribed:Boolean(transcript),characters:transcript.length});
}
