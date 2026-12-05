import { getSession } from '../../_shared/auth.js';
import { error, isSameOrigin, json, safeString } from '../../_shared/http.js';
import { verifyPassword } from '../../_shared/auth.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

async function access(env,request,meetingId,hostKey){
 const meeting=await env.DB.prepare('SELECT id,created_by,is_public,public_host_id,host_key_salt,host_key_hash FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 if(!meeting)return {error:error('Meeting not found.',404),meeting:null};
 const user=await getSession(request,env),customerHost=Number(meeting.is_public)===1?await getCustomerMeetingHost(request,env):null;
 const host=Number(meeting.is_public)===1&&((customerHost&&customerHost.id===meeting.public_host_id)||(hostKey&&await verifyPassword(hostKey,meeting.host_key_salt,meeting.host_key_hash)));
 const authorised=Boolean(host)||(user&&(user.id===meeting.created_by||['admin','principal'].includes(user.role)));
 if(!authorised)return {error:error('Only the meeting host or an authorised Navstar meeting manager can view attendance.',403),meeting};
 return {meeting,user,host:Boolean(host)};
}
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Meeting attendance is unavailable.',503);
 const url=new URL(request.url),meetingId=safeString(url.searchParams.get('meetingId'),80),hostKey=safeString(request.headers.get('x-navstar-host-key'),120);
 if(!meetingId)return error('Meeting ID is required.');
 const auth=await access(env,request,meetingId,hostKey);if(auth.error)return auth.error;
 const rows=await env.DB.prepare(`SELECT identity,display_name,participant_role,participant_email,participant_details_json,is_host,first_joined_at,last_joined_at,last_left_at,total_minutes
  FROM navstar_meeting_participants WHERE meeting_id=? ORDER BY is_host DESC,first_joined_at ASC`).bind(meetingId).all();
 return json({attendees:rows.results||[],count:(rows.results||[]).length});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Meeting attendance is unavailable.',503);
 let body;try{body=await request.json()}catch{return error('Invalid attendance update.');}
 const meetingId=safeString(body.meetingId,80),identity=safeString(body.identity,100),action=safeString(body.action,20);
 if(!meetingId||!identity||!['left'].includes(action))return error('A valid meeting attendance update is required.');
 const row=await env.DB.prepare('SELECT id FROM navstar_meeting_participants WHERE meeting_id=? AND identity=?').bind(meetingId,identity).first();
 if(!row)return error('Attendance record not found.',404);
 await env.DB.prepare(`UPDATE navstar_meeting_participants SET total_minutes=total_minutes+MAX(0,CAST((julianday('now')-julianday(last_joined_at))*1440 AS INTEGER)),last_left_at=CURRENT_TIMESTAMP WHERE meeting_id=? AND identity=?`).bind(meetingId,identity).run();
 return json({updated:true});
}
