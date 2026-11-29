import { useEffect,useRef,useState } from 'react';
import { useParams } from 'react-router-dom';

declare global { interface Window { LivekitClient?: any } }
function loadLiveKit():Promise<any>{
 if(window.LivekitClient)return Promise.resolve(window.LivekitClient);
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector<HTMLScriptElement>('script[data-livekit-sdk]');
  if(existing){existing.addEventListener('load',()=>resolve(window.LivekitClient));existing.addEventListener('error',()=>reject(new Error('LiveKit browser SDK could not load.')));return;}
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/livekit-client/dist/livekit-client.umd.min.js';script.async=true;script.dataset.livekitSdk='true';
  script.onload=()=>window.LivekitClient?resolve(window.LivekitClient):reject(new Error('LiveKit SDK did not initialise.'));
  script.onerror=()=>reject(new Error('LiveKit browser SDK could not load. Check your internet connection and try again.'));
  document.head.appendChild(script);
 });
}
export function MeetingRoomPage(){
 const {id=''}=useParams();
 const [displayName,setDisplayName]=useState(''),[password,setPassword]=useState(''),[hostKey,setHostKey]=useState(''),[participantRole,setParticipantRole]=useState('Guest');
 const [busy,setBusy]=useState(false),[connected,setConnected]=useState(false),[error,setError]=useState('');
 const [meeting,setMeeting]=useState<any>(null),[participants,setParticipants]=useState<string[]>([]);
 const [micOn,setMicOn]=useState(true),[cameraOn,setCameraOn]=useState(true),[sharing,setSharing]=useState(false),[revision,setRevision]=useState(0);
 const [canManageMinutes,setCanManageMinutes]=useState(false),[isHost,setIsHost]=useState(false),[attendees,setAttendees]=useState<any[]>([]),[showSettings,setShowSettings]=useState(false),[showAttendance,setShowAttendance]=useState(true),[hostBusy,setHostBusy]=useState(''),[transcribing,setTranscribing]=useState(false),[minutesBusy,setMinutesBusy]=useState(false),[minutes,setMinutes]=useState(''),[minutesNotice,setMinutesNotice]=useState('');
 const roomRef=useRef<any>(null),videoGridRef=useRef<HTMLDivElement>(null),audioRef=useRef<HTMLDivElement>(null);
 const audioContextRef=useRef<AudioContext|null>(null),audioDestinationRef=useRef<MediaStreamAudioDestinationNode|null>(null),audioSourcesRef=useRef<Set<string>>(new Set()),recorderRef=useRef<MediaRecorder|null>(null),recorderTimerRef=useRef<number|null>(null),transcribingRef=useRef(false),uploadsRef=useRef<Promise<void>[]>([]);
 const addAudioSources=()=>{
  const room=roomRef.current,context=audioContextRef.current,destination=audioDestinationRef.current;if(!room||!context||!destination)return;
  const people=[room.localParticipant,...Array.from(room.remoteParticipants.values())];
  for(const person of people)for(const publication of person.trackPublications.values()){
   const track=publication.track,mediaTrack=track?.mediaStreamTrack;if(track?.kind!=='audio'||!mediaTrack||audioSourcesRef.current.has(mediaTrack.id))continue;
   try{const source=context.createMediaStreamSource(new MediaStream([mediaTrack]));source.connect(destination);audioSourcesRef.current.add(mediaTrack.id);}catch{}
  }
 };
 const attachTracks=()=>{
  const room=roomRef.current,grid=videoGridRef.current,audio=audioRef.current;if(!room||!grid||!audio)return;
  grid.innerHTML='';audio.innerHTML='';
  const people=[room.localParticipant,...Array.from(room.remoteParticipants.values())];
  for(const person of people){
   const card=document.createElement('div');card.className='relative flex min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-950 shadow-lg';
   const placeholder=document.createElement('div');placeholder.className='flex flex-col items-center justify-center gap-3 text-center text-slate-300';
   const avatar=document.createElement('div');avatar.className='flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-2xl font-black text-white shadow-xl';
   const label=person.name||person.identity||'Participant';avatar.textContent=label.split(' ').map((x:string)=>x[0]).slice(0,2).join('').toUpperCase();placeholder.appendChild(avatar);
   const placeholderName=document.createElement('span');placeholderName.className='text-sm font-semibold';placeholderName.textContent=label;placeholder.appendChild(placeholderName);card.appendChild(placeholder);
   const name=document.createElement('div');name.className='absolute bottom-2 left-2 z-10 rounded-lg bg-black/65 px-3 py-1.5 text-xs font-semibold text-white';name.textContent=label;
   let hasVideo=false;
   for(const publication of person.trackPublications.values()){
    const track=publication.track;if(!track)continue;
    if(track.kind==='video'){const element=track.attach();element.className='absolute inset-0 h-full min-h-56 w-full object-cover';(element as HTMLVideoElement).playsInline=true;card.appendChild(element);hasVideo=true;}
    else if(track.kind==='audio'){const element=track.attach();element.autoplay=true;audio.appendChild(element);void element.play?.().catch(()=>{});}
   }
   if(hasVideo)placeholder.remove();
   card.appendChild(name);grid.appendChild(card);
  }
  setParticipants(people.map((p:any)=>p.name||p.identity||'Participant'));
 };
 useEffect(()=>{if(connected){attachTracks();addAudioSources();}},[connected,revision]);
 useEffect(()=>()=>{transcribingRef.current=false;if(recorderTimerRef.current!==null)window.clearInterval(recorderTimerRef.current);recorderRef.current?.stop();void audioContextRef.current?.close();void roomRef.current?.disconnect();roomRef.current=null;},[]);
 const join=async()=>{
  if(!id||password.length<8||displayName.trim().length<2){setError('Enter your name and the meeting password (at least 8 characters).');return;}
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/livekit/token',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({meetingId:id,password,displayName,hostKey,participantRole})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not join the meeting.');
   const sdk=await loadLiveKit(),room=new sdk.Room({adaptiveStream:true,dynacast:true});roomRef.current=room;
   const refresh=()=>{setRevision(v=>v+1);if(recorderRef.current)addAudioSources();};
   room.on(sdk.RoomEvent.TrackSubscribed,refresh).on(sdk.RoomEvent.TrackUnsubscribed,refresh).on(sdk.RoomEvent.ParticipantConnected,()=>{refresh();void refreshAttendance();}).on(sdk.RoomEvent.ParticipantDisconnected,()=>{refresh();void refreshAttendance();}).on(sdk.RoomEvent.LocalTrackPublished,refresh).on(sdk.RoomEvent.LocalTrackUnpublished,refresh).on(sdk.RoomEvent.Disconnected,()=>{setConnected(false);setSharing(false);setTranscribing(false);});
   await room.connect(data.serverUrl,data.participantToken);setMeeting(data.meeting);setCanManageMinutes(Boolean(data.canManageMinutes));setIsHost(Boolean(data.isHost));setConnected(true);
   const attendanceUrl='/api/meetings/attendance?meetingId='+encodeURIComponent(id)+(hostKey?'&hostKey='+encodeURIComponent(hostKey):'');
   if(data.canManageMinutes){const ar=await fetch(attendanceUrl,{credentials:'same-origin',cache:'no-store'});const ad=await ar.json();if(ar.ok)setAttendees(ad.attendees||[]);}
   try{await room.localParticipant.setMicrophoneEnabled(true);setMicOn(true);}catch{setMicOn(false);}
   try{await room.localParticipant.setCameraEnabled(true);setCameraOn(true);}catch{setCameraOn(false);}
   refresh();
  }catch(cause){roomRef.current?.disconnect();roomRef.current=null;setError(cause instanceof Error?cause.message:'Could not connect to the meeting.');}
  finally{setBusy(false);}
 };
 const toggleMic=async()=>{try{const next=!micOn;await roomRef.current?.localParticipant.setMicrophoneEnabled(next);setMicOn(next);}catch{setError('Microphone permission or device is unavailable.');}};
 const toggleCamera=async()=>{try{const next=!cameraOn;await roomRef.current?.localParticipant.setCameraEnabled(next);setCameraOn(next);}catch{setError('Camera permission or device is unavailable.');}};
 const toggleShare=async()=>{try{const next=!sharing;await roomRef.current?.localParticipant.setScreenShareEnabled(next);setSharing(next);setRevision(v=>v+1);}catch{setError('Screen sharing could not start. Check browser permission.');}};
 const uploadAudio=async(blob:Blob)=>{
  const form=new FormData();form.append('meetingId',id);form.append('audio',blob,'meeting-segment.webm');
  const response=await fetch('/api/livekit/transcribe',{method:'POST',credentials:'same-origin',body:form});const result=await response.json();if(!response.ok)throw new Error(result.error||'A meeting audio segment could not be transcribed.');
 };
 const startMinutesCapture=async()=>{
  setError('');setMinutesNotice('');
  try{
   const Context=window.AudioContext;if(!Context||!window.MediaRecorder)throw new Error('This browser does not support live AI minutes capture. Use a current version of Chrome or Edge.');
   const context=new Context(),destination=context.createMediaStreamDestination();await context.resume();audioContextRef.current=context;audioDestinationRef.current=destination;audioSourcesRef.current.clear();addAudioSources();
   const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
   uploadsRef.current=[];transcribingRef.current=true;
   const startSegment=()=>{
    const recorder=new MediaRecorder(destination.stream,{mimeType:mime});recorderRef.current=recorder;
    recorder.ondataavailable=event=>{if(event.data.size>0){const task=uploadAudio(event.data).catch(cause=>{setError(cause instanceof Error?cause.message:'Audio transcription failed.');});uploadsRef.current.push(task);}};
    recorder.onstop=()=>{if(transcribingRef.current)startSegment();};
    recorder.start();
   };
   startSegment();recorderTimerRef.current=window.setInterval(()=>{if(recorderRef.current?.state==='recording')recorderRef.current.stop();},12000);
   setTranscribing(true);setMinutesNotice('AI minutes capture is active. Audio is sent in short temporary segments for transcription; Navstar does not save audio recordings.');
  }catch(cause){setError(cause instanceof Error?cause.message:'AI minutes capture could not start.');}
 };
 const stopAndGenerateMinutes=async()=>{
  setMinutesBusy(true);setError('');setMinutesNotice('Finishing transcription and generating minutes…');
  try{
   transcribingRef.current=false;if(recorderTimerRef.current!==null){window.clearInterval(recorderTimerRef.current);recorderTimerRef.current=null;}
   const recorder=recorderRef.current;
   if(recorder&&recorder.state!=='inactive')await new Promise<void>(resolve=>{recorder.addEventListener('stop',()=>resolve(),{once:true});recorder.stop();});
   recorderRef.current=null;setTranscribing(false);await Promise.all(uploadsRef.current);
   const response=await fetch('/api/livekit/minutes',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({meetingId:id})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'AI minutes could not be generated.');
   setMinutes(result.minutes||'');setMinutesNotice('AI minutes generated. Review the content and correct any names or details that were unclear.');
   await audioContextRef.current?.close();audioContextRef.current=null;audioDestinationRef.current=null;audioSourcesRef.current.clear();
  }catch(cause){setError(cause instanceof Error?cause.message:'AI minutes could not be generated.');setMinutesNotice('');}
  finally{setMinutesBusy(false);}
 };
 const refreshAttendance=async()=>{if(!canManageMinutes)return;try{const url='/api/meetings/attendance?meetingId='+encodeURIComponent(id)+(hostKey?'&hostKey='+encodeURIComponent(hostKey):'');const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(r.ok)setAttendees(d.attendees||[]);}catch{}};
 const hostAction=async(action:string,identity?:string)=>{setHostBusy(action+(identity||''));setError('');try{const r=await fetch('/api/livekit/control',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({meetingId:id,hostKey,action,identity})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Host control failed.');setMinutesNotice(action==='mute_all'?'All participant microphones have been muted.':'Host control applied.');}catch(e){setError(e instanceof Error?e.message:'Host control failed.');}finally{setHostBusy('');}};
 const leave=async()=>{if(transcribing)await stopAndGenerateMinutes();try{await fetch('/api/meetings/attendance',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({meetingId:id,identity:roomRef.current?.localParticipant?.identity,action:'left'})});}catch{}await roomRef.current?.disconnect();roomRef.current=null;setConnected(false);setSharing(false);setParticipants([]);setAttendees([]);};
 const copyMinutes=async()=>{try{await navigator.clipboard.writeText(minutes);setMinutesNotice('Minutes copied to clipboard.');}catch{setMinutesNotice('Clipboard access was blocked by the browser.');}};
 const themes:Record<string,string>={'navstar-blue':'from-[#071a35] via-blue-950 to-[#16477e]','emerald':'from-emerald-950 via-teal-900 to-emerald-700','violet':'from-violet-950 via-indigo-900 to-violet-700','sunset':'from-rose-950 via-orange-900 to-amber-700','midnight':'from-slate-950 via-slate-900 to-slate-700','ocean':'from-cyan-950 via-sky-900 to-blue-700'};
 const themeClass=themes[meeting?.theme]||themes['navstar-blue'];
 return <main className="min-h-screen bg-[#07111f] px-2 py-3 text-white sm:px-4 sm:py-5"><div className="mx-auto max-w-[1600px] space-y-4">
  <header className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-900 bg-gradient-to-r ${themeClass} p-5`}><div><p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">NAVSTAR DIGITAL HUB · LIVE ROOM</p><h1 className="mt-1 text-2xl font-black">{meeting?.title||'Secure online meeting'}</h1><p className="mt-1 text-sm text-blue-100">{meeting?.courseTitle||'Password-protected video classroom'} · {connected?'Connected':'Join with your meeting credentials'}{isHost?' · HOST':''}</p></div><div className="flex flex-wrap gap-2"><span className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold">POWERED BY NAVSTAR SYSTEMS</span><a href="/" className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold text-white">Navstar home</a></div></header>
  {error&&<p role="alert" className="rounded-lg border border-rose-800 bg-rose-950 p-3 text-sm text-rose-100">{error}</p>}
  {!connected?<section className="mx-auto max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl"><h2 className="text-xl font-bold">Join meeting</h2><p className="mt-2 text-sm leading-6 text-slate-300">Enter the name participants should see and the password shared by the meeting organiser.</p><label className="mt-5 block text-sm font-semibold">Your display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={80} autoComplete="name" className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"/></label><label className="mt-4 block text-sm font-semibold">Your role / organisation<select value={participantRole} onChange={e=>setParticipantRole(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"><option>Guest</option><option>Student</option><option>Tutor</option><option>Teacher</option><option>Staff</option><option>Manager</option><option>Presenter</option><option>Observer</option></select></label><label className="mt-4 block text-sm font-semibold">Meeting password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" autoComplete="current-password" className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"/></label><label className="mt-4 block text-sm font-semibold">Host access key (host only)<input value={hostKey} onChange={e=>setHostKey(e.target.value)} type="password" autoComplete="off" placeholder="Leave blank if you are an attendee" className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"/></label><button onClick={()=>void join()} disabled={busy||password.length<8||displayName.trim().length<2} className="mt-5 w-full rounded-lg bg-cyan-600 px-4 py-3 font-bold text-white hover:bg-cyan-500 disabled:opacity-50">{busy?'Connecting…':'Join meeting'}</button><p className="mt-4 text-xs leading-5 text-slate-400">Your browser will ask for microphone and camera permission. You can turn either off after joining.</p></section>:
  <>
   <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900 p-4"><div><p className="text-sm font-semibold text-emerald-300">{isHost?'You are hosting this meeting':'You are in the meeting'}</p><p className="text-xs text-slate-400">{participants.length} participant{participants.length===1?'':'s'} connected · {meeting?.startsAt?new Date(meeting.startsAt).toLocaleString(): 'Live session'}</p></div><div className="flex flex-wrap gap-2">{canManageMinutes&&<button onClick={()=>void hostAction('mute_all')} disabled={Boolean(hostBusy)} className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-200">{hostBusy==='mute_all'?'Muting…':'Mute everyone'}</button>}<button onClick={()=>setShowSettings(v=>!v)} className="rounded-lg border border-white/20 px-3 py-2 text-xs font-bold">Room settings</button><button onClick={()=>void leave()} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-bold hover:bg-rose-600">Leave meeting</button></div></div>
   <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="min-w-0"><div ref={videoGridRef} className="grid min-h-[420px] grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"/><div ref={audioRef} className="hidden"/></div><aside className="space-y-4"><section className="rounded-2xl border border-white/10 bg-slate-900 p-4"><div className="flex items-center justify-between"><h3 className="font-black">People in this room</h3><span className="rounded-full bg-blue-500/20 px-2.5 py-1 text-xs font-bold text-blue-200">{participants.length}</span></div><div className="mt-3 space-y-2">{(attendees.length?attendees:participants.map((name:string)=>({identity:name,display_name:name,participant_role:'Participant',is_host:0}))).map((person:any)=><div key={person.identity} className="flex items-center gap-2 rounded-xl bg-slate-800/80 p-2"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-xs font-black">{String(person.display_name||'P').split(' ').map((x:string)=>x[0]).slice(0,2).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{person.display_name||person.identity}{person.is_host?' · Host':''}</p><p className="text-[11px] text-slate-400">{person.participant_role||'Participant'}</p></div>{canManageMinutes&&!person.is_host&&<div className="flex gap-1"><button title="Mute participant" onClick={()=>void hostAction('mute',person.identity)} className="rounded-lg bg-slate-700 px-2 py-1 text-[10px]">Mute</button><button title="Remove participant" onClick={()=>void hostAction('remove',person.identity)} className="rounded-lg bg-rose-900/70 px-2 py-1 text-[10px]">Remove</button></div>}</div>)}</div></section>{canManageMinutes&&<section className="rounded-2xl border border-white/10 bg-slate-900 p-4"><div className="flex items-center justify-between"><h3 className="font-black">Attendance register</h3><button onClick={()=>void refreshAttendance()} className="text-xs font-bold text-cyan-300">Refresh</button></div><p className="mt-1 text-xs text-slate-400">Names, declared roles and first join times.</p><div className="mt-3 max-h-56 space-y-2 overflow-auto">{attendees.map((person:any)=><div key={person.identity} className="flex items-center justify-between gap-2 border-b border-white/5 pb-2 text-xs"><span className="min-w-0 truncate">{person.display_name} · {person.participant_role}</span><span className="shrink-0 text-slate-400">{person.total_minutes||0} min</span></div>)}</div></section>}</aside></div>{showSettings&&<section className="rounded-2xl border border-white/10 bg-slate-900 p-4"><h3 className="font-black">Room settings</h3><div className="mt-3 flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={showAttendance} onChange={e=>setShowAttendance(e.target.checked)}/> Show attendance panel</label><span className="text-slate-400">Camera and microphone permissions are controlled by your browser.</span></div></section>}
   <nav className="sticky bottom-3 flex flex-wrap justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/95 p-3 shadow-xl backdrop-blur"><button onClick={()=>void toggleMic()} className={`rounded-xl px-4 py-3 text-sm font-bold ${micOn?'bg-slate-700':'bg-rose-700'}`}>{micOn?'Mute microphone':'Unmute microphone'}</button><button onClick={()=>void toggleCamera()} className={`rounded-xl px-4 py-3 text-sm font-bold ${cameraOn?'bg-slate-700':'bg-rose-700'}`}>{cameraOn?'Turn camera off':'Turn camera on'}</button><button onClick={()=>void toggleShare()} className={`rounded-xl px-4 py-3 text-sm font-bold ${sharing?'bg-cyan-700':'bg-slate-700'}`}>{sharing?'Stop presenting':'Share screen / present'}</button></nav>
   <section className="rounded-xl border border-slate-700 bg-slate-900 p-4"><h3 className="font-bold">Meeting participants</h3><div className="mt-2 flex flex-wrap gap-2">{participants.map(name=><span key={name} className="rounded-full bg-slate-800 px-3 py-1 text-xs">{name}</span>)}</div></section>
   {canManageMinutes&&<section className="space-y-3 rounded-xl border border-cyan-900 bg-slate-900 p-4"><div><h3 className="font-bold">AI meeting minutes</h3><p className="mt-1 text-xs leading-5 text-slate-300">Capture the room's mixed audio in short temporary segments, transcribe with Cloudflare Workers AI, then generate structured minutes. Navstar does not store audio recordings; only transcript text and generated minutes are retained.</p></div>{!transcribing?<button disabled={minutesBusy} onClick={()=>void startMinutesCapture()} className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-bold hover:bg-cyan-600 disabled:opacity-50">Start AI minutes capture</button>:<div className="flex flex-wrap items-center gap-3"><span className="rounded-full bg-rose-900 px-3 py-1 text-xs font-bold text-rose-100">TRANSCRIPTION ACTIVE</span><button disabled={minutesBusy} onClick={()=>void stopAndGenerateMinutes()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold hover:bg-emerald-600">Stop & generate minutes</button></div>}{minutesNotice&&<p role="status" className="text-xs text-cyan-200">{minutesNotice}</p>}{minutes&&<div className="space-y-2"><div className="flex items-center justify-between gap-3"><h4 className="font-semibold">Generated meeting minutes</h4><button onClick={()=>void copyMinutes()} className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold">Copy minutes</button></div><pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-200">{minutes}</pre></div>}</section>}
  </>}
  <p className="text-center text-xs text-slate-500">Navstar Digital Hub · Secure live classroom and meeting space · Powered by Navstar Systems</p>
 </div></main>;
}
