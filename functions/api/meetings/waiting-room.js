import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString } from '../../_shared/http.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

async function resolveHost(request,env,meeting,hostKey=''){
 const user=await getSession(request,env),customerHost=Number(meeting.is_public)===1?await getCustomerMeetingHost(request,env):null;
 const keyMatch=Boolean(hostKey&&meeting.host_key_hash&&await verifyPassword(hostKey,meeting.host_key_salt,meeting.host_key_hash));
 return Boolean((user&&(user.id===meeting.created_by||['admin','principal'].includes(user.role)))||(customerHost&&customerHost.id===meeting.public_host_id)||keyMatch);
}
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Meeting service is unavailable.',503);
 const url=new URL(request.url),meetingId=safeString(url.searchParams.get('meetingId'),80);
 if(!meetingId)return error('Meeting ID is required.');
 const meeting=await env.DB.prepare('SELECT id,is_public,created_by,public_host_id,host_key_salt,host_key_hash,meeting_settings_json FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 if(!meeting)return error('Meeting not found.',404);
 if(!await resolveHost(request,env,meeting,safeString(request.headers.get('x-navstar-host-key'),120)))return error('Only the meeting host can manage the waiting room.',403);
 const rows=await env.DB.prepare("SELECT id,email,display_name,participant_role,details_json,status,requested_at FROM navstar_meeting_waiting_room WHERE meeting_id=? ORDER BY CASE status WHEN 'waiting' THEN 0 ELSE 1 END,requested_at").bind(meetingId).all();
 let settings={};try{settings=JSON.parse(meeting.meeting_settings_json||'{}')}catch{}
 return json({requests:rows.results||[],settings});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Meeting service is unavailable.',503);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid waiting-room action.');}
 const meetingId=safeString(body.meetingId,80),email=safeString(body.email,180).toLowerCase(),action=safeString(body.action,20);
 if(!meetingId||!email||!['admit','deny'].includes(action))return error('Meeting, attendee email and action are required.');
 const meeting=await env.DB.prepare('SELECT id,is_public,created_by,public_host_id,host_key_salt,host_key_hash FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 if(!meeting)return error('Meeting not found.',404);
 if(!await resolveHost(request,env,meeting,safeString(body.hostKey,120)))return error('Only the meeting host can review waiting-room requests.',403);
 const result=await env.DB.prepare("UPDATE navstar_meeting_waiting_room SET status=?,reviewed_at=CURRENT_TIMESTAMP,reviewed_by=? WHERE meeting_id=? AND lower(email)=lower(?) AND status='waiting'").bind(action==='admit'?'admitted':'denied',(await getSession(request,env))?.id||'meeting-host',meetingId,email).run();
 if(!result.meta?.changes)return error('This waiting-room request is no longer pending.',409);
 return json({updated:true,status:action==='admit'?'admitted':'denied',email});
}
