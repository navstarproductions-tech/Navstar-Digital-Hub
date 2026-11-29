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
 const [displayName,setDisplayName]=useState(''),[password,setPassword]=useState('');
 const [busy,setBusy]=useState(false),[connected,setConnected]=useState(false),[error,setError]=useState('');
 const [meeting,setMeeting]=useState<any>(null),[participants,setParticipants]=useState<string[]>([]);
 const [micOn,setMicOn]=useState(true),[cameraOn,setCameraOn]=useState(true),[sharing,setSharing]=useState(false),[revision,setRevision]=useState(0);
 const roomRef=useRef<any>(null),videoGridRef=useRef<HTMLDivElement>(null),audioRef=useRef<HTMLDivElement>(null);
 const attachTracks=()=>{
  const room=roomRef.current,grid=videoGridRef.current,audio=audioRef.current;if(!room||!grid||!audio)return;
  grid.innerHTML='';audio.innerHTML='';
  const people=[room.localParticipant,...Array.from(room.remoteParticipants.values())];
  for(const person of people){
   const card=document.createElement('div');card.className='relative min-h-48 overflow-hidden rounded-xl bg-slate-900';
   const name=document.createElement('div');name.className='absolute bottom-2 left-2 z-10 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white';name.textContent=person.name||person.identity||'Participant';
   let hasVideo=false;
   for(const publication of person.trackPublications.values()){
    const track=publication.track;if(!track)continue;
    if(track.kind==='video'){
     const element=track.attach();element.className='h-full min-h-48 w-full object-cover';(element as HTMLVideoElement).playsInline=true;card.appendChild(element);hasVideo=true;
    }else if(track.kind==='audio'){
     const element=track.attach();element.autoplay=true;audio.appendChild(element);void element.play?.().catch(()=>{});
    }
   }
   if(hasVideo){card.appendChild(name);grid.appendChild(card);}
  }
  const names=people.map((p:any)=>p.name||p.identity||'Participant');setParticipants(names);
 };
 useEffect(()=>{if(connected)attachTracks();},[connected,revision]);
 useEffect(()=>()=>{void roomRef.current?.disconnect();roomRef.current=null;},[]);
 const join=async()=>{
  if(!id||password.length<8||displayName.trim().length<2){setError('Enter your name and the meeting password (at least 8 characters).');return;}
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/livekit/token',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({meetingId:id,password,displayName})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not join the meeting.');
   const sdk=await loadLiveKit(),room=new sdk.Room({adaptiveStream:true,dynacast:true});
   roomRef.current=room;
   const refresh=()=>setRevision(v=>v+1);
   room.on(sdk.RoomEvent.TrackSubscribed,refresh).on(sdk.RoomEvent.TrackUnsubscribed,refresh).on(sdk.RoomEvent.ParticipantConnected,refresh).on(sdk.RoomEvent.ParticipantDisconnected,refresh).on(sdk.RoomEvent.LocalTrackPublished,refresh).on(sdk.RoomEvent.LocalTrackUnpublished,refresh).on(sdk.RoomEvent.Disconnected,()=>{setConnected(false);setSharing(false);});
   await room.connect(data.serverUrl,data.participantToken);
   setMeeting(data.meeting);setConnected(true);
   try{await room.localParticipant.setMicrophoneEnabled(true);setMicOn(true);}catch{setMicOn(false);}
   try{await room.localParticipant.setCameraEnabled(true);setCameraOn(true);}catch{setCameraOn(false);}
   refresh();
  }catch(cause){roomRef.current?.disconnect();roomRef.current=null;setError(cause instanceof Error?cause.message:'Could not connect to the meeting.');}
  finally{setBusy(false);}
 };
 const toggleMic=async()=>{try{const next=!micOn;await roomRef.current?.localParticipant.setMicrophoneEnabled(next);setMicOn(next);}catch{setError('Microphone permission or device is unavailable.');}};
 const toggleCamera=async()=>{try{const next=!cameraOn;await roomRef.current?.localParticipant.setCameraEnabled(next);setCameraOn(next);}catch{setError('Camera permission or device is unavailable.');}};
 const toggleShare=async()=>{try{const next=!sharing;await roomRef.current?.localParticipant.setScreenShareEnabled(next);setSharing(next);setRevision(v=>v+1);}catch{setError('Screen sharing could not start. Check browser permission.');}};
 const leave=async()=>{await roomRef.current?.disconnect();roomRef.current=null;setConnected(false);setSharing(false);setParticipants([]);};
 return <main className="min-h-screen bg-slate-950 px-3 py-6 text-white sm:px-6">
  <div className="mx-auto max-w-7xl space-y-5">
   <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-900 bg-gradient-to-r from-[#071a35] via-blue-950 to-[#16477e] p-5">
    <div><p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">NAVSTAR DIGITAL HUB · LIVE ROOM</p><h1 className="mt-1 text-2xl font-black">{meeting?.title||'Secure online meeting'}</h1><p className="mt-1 text-sm text-blue-100">{meeting?.courseTitle||'Password-protected video classroom'} · {connected?'Connected':'Join with your meeting credentials'}</p></div>
    <a href="/" className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold text-white">Navstar home</a>
   </header>
   {error&&<p role="alert" className="rounded-lg border border-rose-800 bg-rose-950 p-3 text-sm text-rose-100">{error}</p>}
   {!connected?<section className="mx-auto max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl"><h2 className="text-xl font-bold">Join meeting</h2><p className="mt-2 text-sm leading-6 text-slate-300">Enter the name participants should see and the password shared by the meeting organiser.</p><label className="mt-5 block text-sm font-semibold">Your display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={80} autoComplete="name" className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"/></label><label className="mt-4 block text-sm font-semibold">Meeting password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" autoComplete="current-password" className="mt-2 h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white"/></label><button onClick={()=>void join()} disabled={busy||password.length<8||displayName.trim().length<2} className="mt-5 w-full rounded-lg bg-cyan-600 px-4 py-3 font-bold text-white hover:bg-cyan-500 disabled:opacity-50">{busy?'Connecting…':'Join meeting'}</button><p className="mt-4 text-xs leading-5 text-slate-400">Your browser will ask for microphone and camera permission. You can turn either off after joining.</p></section>:
   <>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-emerald-300">You are in the meeting</p><p className="text-xs text-slate-400">{participants.length} participant{participants.length===1?'':'s'} connected</p></div><button onClick={()=>void leave()} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-bold hover:bg-rose-600">Leave meeting</button></div>
    <div ref={videoGridRef} className="grid min-h-64 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"/>
    <div ref={audioRef} className="hidden"/>
    <nav className="sticky bottom-3 flex flex-wrap justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/95 p-3 shadow-xl backdrop-blur">
     <button onClick={()=>void toggleMic()} className={`rounded-xl px-4 py-3 text-sm font-bold ${micOn?'bg-slate-700':'bg-rose-700'}`}>{micOn?'Mute microphone':'Unmute microphone'}</button>
     <button onClick={()=>void toggleCamera()} className={`rounded-xl px-4 py-3 text-sm font-bold ${cameraOn?'bg-slate-700':'bg-rose-700'}`}>{cameraOn?'Turn camera off':'Turn camera on'}</button>
     <button onClick={()=>void toggleShare()} className={`rounded-xl px-4 py-3 text-sm font-bold ${sharing?'bg-cyan-700':'bg-slate-700'}`}>{sharing?'Stop presenting':'Share screen / present'}</button>
    </nav>
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4"><h3 className="font-bold">Meeting participants</h3><div className="mt-2 flex flex-wrap gap-2">{participants.map(name=><span key={name} className="rounded-full bg-slate-800 px-3 py-1 text-xs">{name}</span>)}</div></section>
   </>}
   <p className="text-center text-xs text-slate-500">Navstar Digital Hub · Secure live classroom and meeting space</p>
  </div>
 </main>;
}
