import { getSession, verifyPassword } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString } from '../../_shared/http.js';
import { getCustomerMeetingHost } from '../../_shared/public-meeting-host.js';

function b64(value){const bytes=new TextEncoder().encode(value);let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
async function serviceToken(env,roomName){
 const now=Math.floor(Date.now()/1000),head=b64(JSON.stringify({alg:'HS256',typ:'JWT'})),body=b64(JSON.stringify({iss:env.LIVEKIT_API_KEY,sub:'navstar-meeting-host',nbf:now-5,iat:now,exp:now+300,video:{roomAdmin:true,room:roomName}})),input=head+'.'+body;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.LIVEKIT_API_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sig=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(input));
 let binary='';for(const b of new Uint8Array(sig))binary+=String.fromCharCode(b);
 return input+'.'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function authorised(env,request,meeting,hostKey){
 const user=await getSession(request,env),customerHost=Number(meeting.is_public)===1?await getCustomerMeetingHost(request,env):null;
 const host=Number(meeting.is_public)===1&&((customerHost&&customerHost.id===meeting.public_host_id)||(Boolean(hostKey)&&await verifyPassword(hostKey,meeting.host_key_salt,meeting.host_key_hash)));
 return Boolean(host)||(user&&(user.id===meeting.created_by||['admin','principal'].includes(user.role)));
}
async function lk(env,roomName,method,payload){
 const token=await serviceToken(env,roomName);
 const base=String(env.LIVEKIT_URL).trim().replace(/^wss:/i,'https:').replace(/^ws:/i,'http:').replace(/\/$/,'');
 const response=await fetch(base+'/twirp/livekit.RoomService/'+method,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.msg||data.error||'LiveKit could not apply that host control.');
 return data;
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET||!env.LIVEKIT_URL)return error('LiveKit host controls are not configured.',503);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid host control request.');}
 const meetingId=safeString(body.meetingId,80),action=safeString(body.action,30),hostKey=safeString(body.hostKey,120);
 if(!meetingId)return error('Meeting ID is required.');
 const meeting=await env.DB.prepare('SELECT id,room_name,created_by,is_public,host_key_salt,host_key_hash,status FROM navstar_meetings WHERE id=?').bind(meetingId).first();
 if(!meeting)return error('Meeting not found.',404);
 if(!await authorised(env,request,meeting,hostKey))return error('Only the host or an authorised meeting manager can use host controls.',403);
 if(meeting.status==='completed'||meeting.status==='cancelled')return error('This meeting is closed.',410);
 try{
  if(action==='end_meeting'){
   await lk(env,meeting.room_name,'DeleteRoom',{room:meeting.room_name});
   await env.DB.prepare("UPDATE navstar_meetings SET status='completed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(meetingId).run();
   return json({updated:true,status:'completed',action});
  }
  if(action==='mute_all'||action==='video_off_all'){
   const listed=await lk(env,meeting.room_name,'ListParticipants',{room:meeting.room_name});
   let muted=0;
   for(const person of listed.participants||[])for(const track of person.tracks||[])if(action==='mute_all'?(track.type==='AUDIO'||track.type===0):(track.type==='VIDEO'||track.type===1)){
    await lk(env,meeting.room_name,'MutePublishedTrack',{room:meeting.room_name,identity:person.identity,track_sid:track.sid,muted:true});muted++;
   }
   return json({updated:true,mutedTracks:muted,action});
  }
  const identity=safeString(body.identity,100);
  if(!identity)return error('Participant identity is required.');
  if(action==='remove')await lk(env,meeting.room_name,'RemoveParticipant',{room:meeting.room_name,identity});
  else if(action==='mute'||action==='unmute'||action==='video_off'){
   const listed=await lk(env,meeting.room_name,'ListParticipants',{room:meeting.room_name});
   const person=(listed.participants||[]).find(p=>p.identity===identity);
   if(!person)return error('Participant is no longer in the meeting.',404);
   const tracks=(person.tracks||[]).filter(t=>action==='video_off'?(t.type==='VIDEO'||t.type===1):(t.type==='AUDIO'||t.type===0));
   for(const track of tracks)await lk(env,meeting.room_name,'MutePublishedTrack',{room:meeting.room_name,identity,track_sid:track.sid,muted:action==='mute'||action==='video_off'});
  }else return error('Unsupported host control.');
  return json({updated:true,action,identity});
 }catch(cause){return error(cause instanceof Error?cause.message:'LiveKit host control failed.',502);}
}
