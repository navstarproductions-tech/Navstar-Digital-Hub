import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, ImagePlus, LoaderCircle, Megaphone, Share2, Sparkles, WandSparkles } from 'lucide-react';
import { INITIAL_COURSES } from '@/data/courses';
import type { Course } from '@/types';
import { downloadNavstarAcademicCalendarPdf } from '@/lib/receipt-pdf';

type Intake={name:string;enrollmentOpen:string;enrollmentClose:string;trainingStart?:string;trainingEnd?:string;status?:string};
type ArtworkKind='poster'|'banner';
type CampaignKind='intake'|'course'|'general';
type DesignStyle='navstar'|'emerald'|'midnight'|'gold';
function courseText(c:Course,showFees:boolean,showDurations:boolean){return c.title+(showDurations&&c.duration?' · '+c.duration:'')+(showFees?(Number(c.price)>0?' · KSh '+Number(c.price).toLocaleString('en-KE'):' · Fee TBC'):'');}
function drawCourseGrid(ctx:CanvasRenderingContext2D,courses:Course[],x:number,y:number,width:number,accent:string,showFees:boolean,showDurations:boolean,cardHeight=58){const gap=10,columns=2,cardWidth=(width-gap)/2;courses.slice(0,10).forEach((course,index)=>{const col=index%columns,row=Math.floor(index/columns),cx=x+col*(cardWidth+gap),cy=y+row*(cardHeight+8);ctx.fillStyle='rgba(255,255,255,.94)';ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(cx,cy,cardWidth,cardHeight,9);ctx.fill();ctx.stroke();ctx.fillStyle=accent;ctx.beginPath();ctx.arc(cx+24,cy+cardHeight/2,15,0,Math.PI*2);ctx.fill();ctx.fillStyle='#062b52';ctx.font='800 12px Arial';ctx.textAlign='center';ctx.fillText((course.title||'ICT').replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase()||'ICT',cx+24,cy+cardHeight/2+4);ctx.textAlign='left';ctx.fillStyle='#092b58';ctx.font='800 14px Arial';const label=course.title.length>30?course.title.slice(0,28)+'…':course.title;ctx.fillText(label,cx+47,cy+23);const meta=[showDurations?course.duration:'',showFees?(Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE'):'Fee TBC'):''].filter(Boolean).join('  •  ');if(meta){ctx.fillStyle='#176b59';ctx.font='700 11px Arial';ctx.fillText(meta,cx+47,cy+42);}});return y+Math.ceil(Math.min(courses.length,10)/2)*(cardHeight+8);}

function dateLabel(value?:string){if(!value)return 'To be confirmed';const d=new Date(value+'T12:00:00+03:00');return new Intl.DateTimeFormat('en-KE',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Nairobi'}).format(d);}
function drawWrapped(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,maxWidth:number,lineHeight:number,maxLines=4){const words=text.split(/\s+/);let line='',lines=0;for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxWidth&&line){ctx.fillText(line,x,y);line=word;y+=lineHeight;lines++;if(lines>=maxLines)return y;}else line=test;}if(line)ctx.fillText(line,x,y);return y+lineHeight;}
async function renderArtwork(background:string,kind:ArtworkKind,title:string,subtitle:string,details:string[],courses:Course[],intake:Intake|null,variant=0,style:DesignStyle='navstar',accentOverride='#f5c75b',showFees=true,showDurations=true,customCta='ENROL TODAY — TAKE THE NEXT STEP!'):Promise<Blob>{
 const width=kind==='poster'?1080:1600,height=kind==='poster'?1350:900;
 const outputWidth=kind==='poster'?2480:1920,outputHeight=kind==='poster'?3508:1080;
 const img=new Image();img.src=background;await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Generated artwork could not be opened.'));});
 const canvas=document.createElement('canvas');canvas.width=outputWidth;canvas.height=outputHeight;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Artwork editor is unavailable.');
 const scale=Math.max(outputWidth/img.width,outputHeight/img.height),iw=img.width*scale,ih=img.height*scale;ctx.drawImage(img,(outputWidth-iw)/2,(outputHeight-ih)/2,iw,ih);
 const stylePalettes:Record<DesignStyle,string[]>={navstar:['rgba(3,18,43,.95)','rgba(4,36,68,.76)','rgba(0,96,83,.88)'],emerald:['rgba(2,38,35,.96)','rgba(4,91,69,.84)','rgba(6,57,74,.9)'],midnight:['rgba(9,15,48,.97)','rgba(19,38,91,.86)','rgba(3,63,91,.92)'],gold:['rgba(42,29,9,.96)','rgba(79,55,13,.84)','rgba(7,65,59,.9)']};
 const palette=stylePalettes[style];const gradient=ctx.createLinearGradient(0,0,outputWidth,outputHeight);gradient.addColorStop(0,palette[0]);gradient.addColorStop(.58,palette[1]);gradient.addColorStop(1,palette[2]);ctx.fillStyle=gradient;ctx.fillRect(0,0,outputWidth,outputHeight);
 ctx.scale(outputWidth/width,outputHeight/height);
 if(variant===1){ctx.fillStyle='rgba(3,22,55,.38)';ctx.fillRect(0,0,width,kind==='poster'?210:190);ctx.fillStyle='rgba(7,130,103,.32)';ctx.fillRect(0,height-180,width,180);}
 if(variant===2){ctx.fillStyle='rgba(2,17,39,.24)';ctx.beginPath();ctx.moveTo(width*.72,0);ctx.lineTo(width,0);ctx.lineTo(width,height);ctx.lineTo(width*.54,height);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(245,199,91,.18)';ctx.fillRect(0,height*.78,width,height*.22);}
 const accent=accentOverride||['#f5c75b','#65dfbd','#f2a85b'][variant%3];
 ctx.strokeStyle=accent;ctx.lineWidth=variant===1?10:variant===2?4:3;ctx.strokeRect(variant===1?18:20,variant===1?18:20,width-(variant===1?36:40),height-(variant===1?36:40));
 const logo=new Image();logo.src='/Navstar_Official_Logo.jpg';try{await new Promise<void>((resolve,reject)=>{logo.onload=()=>resolve();logo.onerror=()=>reject(new Error('Logo unavailable'));});ctx.fillStyle='rgba(255,255,255,.96)';ctx.beginPath();ctx.roundRect(20,20,145,88,12);ctx.fill();const logoScale=Math.min(125/logo.width,68/logo.height);ctx.drawImage(logo,30+(125-logo.width*logoScale)/2,30+(68-logo.height*logoScale)/2,logo.width*logoScale,logo.height*logoScale);}catch{/* keep artwork usable if the logo asset is unavailable */}
 const pad=kind==='poster'?68:72;
 const wrapped=(text:string,x:number,y:number,maxWidth:number,font:string,color:string,lineHeight:number,maxLines:number)=>{ctx.font=font;ctx.fillStyle=color;return drawWrapped(ctx,text,x,y,maxWidth,lineHeight,maxLines);};
 if(kind==='banner'){
  ctx.fillStyle=accent;ctx.fillRect(pad,70,125,9);
  ctx.fillStyle='#fff';ctx.font='800 36px Arial';ctx.fillText('NAVSTAR DIGITAL HUB',pad+112,122);
  ctx.fillStyle=accent;ctx.font='700 24px Arial';ctx.fillText('HOME OF TECHNOCRATS',pad+112,162);
  wrapped(title.toUpperCase(),pad,275,665,'900 78px Arial','#fff',88,2);
  wrapped(subtitle,pad,480,650,'600 34px Arial','#b9eee5',45,3);
  ctx.fillStyle='rgba(0,0,0,.32)';ctx.fillRect(pad,700,665,120);
  ctx.fillStyle='#f5c75b';ctx.font='800 31px Arial';ctx.fillText(customCta.slice(0,30).toUpperCase(),pad+25,746);
  ctx.fillStyle='#fff';ctx.font='700 25px Arial';ctx.fillText('navstardigitalhub.co.ke/courses',pad+25,785);
  ctx.font='600 23px Arial';ctx.fillText('0797 688 576  |  0706 637 485',pad+25,813);
  const px=790,py=55,pw=740,ph=790;ctx.fillStyle='rgba(3,16,36,.78)';ctx.strokeStyle='rgba(245,199,91,.8)';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(px,py,pw,ph,28);ctx.fill();ctx.stroke();
  let y=py+65;ctx.fillStyle='#f5c75b';ctx.font='800 27px Arial';ctx.fillText('INTAKE & ENROLMENT DETAILS',px+38,y);y+=48;
  for(const detail of details){ctx.fillStyle='#f5c75b';ctx.beginPath();ctx.arc(px+45,y-8,6,0,Math.PI*2);ctx.fill();y=wrapped(detail,px+68,y,pw-105,'600 24px Arial','#fff',34,3)+15;}
  if(courses.length){y=Math.min(y+6,py+380);ctx.fillStyle='#f5c75b';ctx.font='800 23px Arial';ctx.fillText('AVAILABLE COURSES',px+38,y);y+=16;drawCourseGrid(ctx,courses,px+30,y,pw-60,accent,showFees,showDurations,48);}
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.font='700 16px Arial';ctx.textAlign='right';ctx.fillText('GENERATED BY NAVSTAR SYSTEMS',width-pad,height-20);ctx.textAlign='left';
 }else{
  ctx.fillStyle=accent;ctx.fillRect(pad,65,112,8);
  ctx.fillStyle='#fff';ctx.font='800 33px Arial';ctx.fillText('NAVSTAR DIGITAL HUB',pad+112,115);
  ctx.fillStyle=accent;ctx.font='700 22px Arial';ctx.fillText('HOME OF TECHNOCRATS',pad+112,151);
  let y=255;y=wrapped(title.toUpperCase(),pad,y,width-pad*2,'900 66px Arial','#fff',76,2);
  y=wrapped(subtitle,pad,y+12,width-pad*2,'600 28px Arial','#b9eee5',38,3)+20;
  for(const detail of details){ctx.fillStyle='#f5c75b';ctx.beginPath();ctx.arc(pad+6,y-8,6,0,Math.PI*2);ctx.fill();y=wrapped(detail,pad+28,y,width-pad*2-28,'600 23px Arial','#fff',32,3)+9;}
  if(courses.length){const footerY=height-145;y=Math.min(y+4,footerY-410);ctx.fillStyle='#f5c75b';ctx.font='800 22px Arial';ctx.fillText('COURSES & DIGITAL SKILLS',pad,y);y+=15;drawCourseGrid(ctx,courses,pad,y,width-pad*2,accent,showFees,showDurations,62);}
  const footerY=height-145;ctx.fillStyle='rgba(0,0,0,.42)';ctx.fillRect(0,footerY,width,height-footerY);
  ctx.fillStyle='#f5c75b';ctx.font='800 29px Arial';ctx.fillText(customCta.slice(0,30).toUpperCase(),pad,footerY+48);
  ctx.fillStyle='#fff';ctx.font='700 24px Arial';ctx.fillText('navstardigitalhub.co.ke/courses',pad,footerY+88);
  ctx.font='600 21px Arial';ctx.fillText('0797 688 576  |  0706 637 485  |  Bungoma, Kenya',pad,footerY+122);
  ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,.9)';ctx.font='700 17px Arial';ctx.fillText('GENERATED BY NAVSTAR SYSTEMS',width-pad,height-15);ctx.textAlign='left';
 }
 if(intake?.name){ctx.fillStyle='rgba(245,199,91,.18)';ctx.fillRect(width-pad-260,22,260,36);ctx.fillStyle='#fff';ctx.font='700 16px Arial';ctx.textAlign='center';ctx.fillText(intake.name.toUpperCase(),width-pad-130,46);ctx.textAlign='left';}
 return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not export the artwork as a JPG.')),'image/jpeg',.97));
}
export function CampaignStudioWorkspace(){
 const [activeTab,setActiveTab]=useState<'artwork'|'calendar'>('artwork');
 const [campaign,setCampaign]=useState<CampaignKind>('intake');
 const [format,setFormat]=useState<ArtworkKind>('poster');
 const [title,setTitle]=useState('JANUARY 2027 INTAKE');
 const [subtitle,setSubtitle]=useState('Your next step into the digital era starts here.');
 const [extra,setExtra]=useState('Limited places available. Apply early and secure your place.');
 const [courses,setCourses]=useState<Course[]>(INITIAL_COURSES);
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [intake,setIntake]=useState<Intake|null>(null);
 const [background,setBackground]=useState('');
 const [finalImage,setFinalImage]=useState('');
 const [finalImages,setFinalImages]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [progress,setProgress]=useState('');
 const [calendarYear,setCalendarYear]=useState(2027);
 const [calendarBusy,setCalendarBusy]=useState(false);
 const [designStyle,setDesignStyle]=useState<DesignStyle>('navstar');
 const [accentColor,setAccentColor]=useState('#f5c75b');
 const [showCourseFees,setShowCourseFees]=useState(true);
 const [showCourseDurations,setShowCourseDurations]=useState(true);
 const [customCta,setCustomCta]=useState('ENROL TODAY — TAKE THE NEXT STEP!');
 const [artworkReady,setArtworkReady]=useState(false);
 useEffect(()=>{let active=true;Promise.all([
  fetch('/api/intake',{cache:'no-store'}).then(r=>r.ok?r.json():null),
  fetch('/api/courses',{cache:'no-store'}).then(r=>r.ok?r.json():null)
 ]).then(([i,c])=>{if(!active)return;const next=i?.intake as Intake|null;if(next?.name&&['open','upcoming'].includes(String(next.status))){setIntake(next);setTitle(next.name.toUpperCase());}else{setIntake(null);}
  if(Array.isArray(c?.courses)&&c.courses.length){const live=(c.courses as Course[]).map(x=>({...x,image:x.image||INITIAL_COURSES.find(f=>f.id===x.id)?.image||''}));if(live.length)setCourses(live);}
 }).catch(()=>{if(active)setError('Could not refresh the live intake or course catalogue. Check the published records before generating.');});return()=>{active=false;};},[]);
 const chosen=useMemo(()=>courses.filter(c=>selectedIds.includes(c.id)),[courses,selectedIds]);
 const isIntake=campaign==='intake';
 const details=useMemo(()=>campaign==='intake'?[
  'ENROLMENT OPENS: '+dateLabel(intake?.enrollmentOpen),
  'APPLICATION DEADLINE: '+dateLabel(intake?.enrollmentClose),
  'HOW TO APPLY: Visit Courses → choose a programme → select Enrol Now to open its application form.',
  'Complete the six application steps: personal profile, contacts, identity document, course and education, emergency/support details, then declaration and email/phone verification.',
  'Submit your verified application and follow the M-Pesa admission payment prompt and instructions shown.'
 ]:campaign==='course'?[
  'Practical, hands-on digital and technology training.',
  'Choose your programme and review its duration and published fee.',
  'Apply online at navstardigitalhub.co.ke/enrollment.'
 ]:[
  extra,
  'Visit navstardigitalhub.co.ke or contact our team for details.'
 ],[campaign,intake,extra]);
 const generate=async()=>{
  setBusy(true);setError('');setProgress('Preparing a Navstar-branded AI art direction…');setFinalImage('');setFinalImages([]);
  try{
   const prompt='Create a premium, visually striking, photorealistic digital advertising background for a Kenyan ICT and technology training hub called Navstar Digital Hub. Theme: '+(campaign==='intake'?'future-ready student intake and digital skills education':campaign==='course'?'modern computer programming, robotics, web design and digital creativity':'premium modern digital technology announcement')+'. Style: sophisticated cinematic blue, emerald green and gold lighting, modern technology campus, subtle holographic interface motifs, professional photography, elegant depth, premium commercial campaign art. No text, no letters, no logos, no watermarks, no typography. Leave a clean dark negative-space area for legible text overlay. Aspect ratio '+(format==='poster'?'4:5 portrait':'16:9 landscape')+'.';
   const response=await fetch('/api/ai-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,width:format==='poster'?1024:1536,height:format==='poster'?1280:864})});
   const payload=await response.json() as {image?:string;error?:string};if(!response.ok||!payload.image)throw new Error(payload.error||'Navstar AI image generation failed.');
   setBackground(payload.image);setProgress('Composing the final artwork and watermark…');
   const artworkCourses=campaign==='intake'?courses:chosen;
   const blobs=await Promise.all([0,1,2].map(variant=>renderArtwork(payload.image!,format,title,subtitle,details,artworkCourses,intake,variant,designStyle,accentColor,showCourseFees,showCourseDurations,customCta)));
   const urls=blobs.map(blob=>URL.createObjectURL(blob));setFinalImages(urls);setFinalImage(urls[0]);setArtworkReady(true);setProgress('Three distinct branded designs generated. Posters are A4 print-size JPGs at 300 DPI; banners are 1920 × 1080 JPGs.');
  }catch(cause){setError(cause instanceof Error?cause.message:'The campaign artwork could not be generated.');setProgress('');}
  finally{setBusy(false);}
 };
 const save=(url=finalImage,index=0)=>{if(!url)return;const a=document.createElement('a');a.href=url;a.download='Navstar-'+campaign+'-'+format+'-design-'+(index+1)+'-'+new Date().toISOString().slice(0,10)+'.jpg';a.click();};
 const share=async()=>{if(!finalImage)return;try{const response=await fetch(finalImage);const blob=await response.blob();const file=new File([blob],'Navstar-Campaign.jpg',{type:'image/jpeg'});if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})))await navigator.share({files:[file],title:'Navstar Digital Hub',text:'Generated by Navstar Systems'});else save();}catch(cause){if(cause instanceof Error&&cause.name==='AbortError')return;save();}};
 useEffect(()=>{if(!background||!artworkReady)return;let cancelled=false;void Promise.all([0,1,2].map(variant=>renderArtwork(background,format,title,subtitle,details,campaign==='intake'?courses:chosen,intake,variant,designStyle,accentColor,showCourseFees,showCourseDurations,customCta))).then(blobs=>{if(cancelled)return;const urls=blobs.map(blob=>URL.createObjectURL(blob));setFinalImages(old=>{old.forEach(url=>URL.revokeObjectURL(url));return urls;});setFinalImage(urls[0]);}).catch(cause=>{if(!cancelled)setError(cause instanceof Error?cause.message:'Live preview update failed.');});return()=>{cancelled=true;};},[background,artworkReady,format,title,subtitle,details,campaign,courses,chosen,intake,designStyle,accentColor,showCourseFees,showCourseDurations,customCta]);
 return <div className="space-y-6">
  <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#071b37] via-[#0d3156] to-[#075d58] p-5 text-white sm:p-7"><div className="flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-amber-300"><Sparkles className="h-4 w-4"/> Navstar AI Creative Studio</div><h2 className="mt-2 text-2xl font-black sm:text-3xl">Campaign posters & banners</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-blue-100">Generate original campaign artwork using Navstar AI, then automatically compose real intake dates, course details, enrolment steps, contact details and a visible system watermark. Export high-quality JPGs for WhatsApp Status, Facebook and other social channels.</p></div>
  <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
   <button type="button" onClick={()=>setActiveTab('artwork')} className={'flex min-h-14 items-center justify-center gap-2 rounded-xl px-3 py-3 text-center text-xs font-black sm:text-sm '+(activeTab==='artwork'?'bg-gradient-to-r from-blue-900 to-emerald-800 text-white shadow-lg':'text-slate-600 hover:bg-slate-50')}><ImagePlus className="h-5 w-5"/>AI Poster & Banner Studio</button>
   <button type="button" onClick={()=>setActiveTab('calendar')} className={'flex min-h-14 items-center justify-center gap-2 rounded-xl px-3 py-3 text-center text-xs font-black sm:text-sm '+(activeTab==='calendar'?'bg-gradient-to-r from-blue-900 to-emerald-800 text-white shadow-lg':'text-slate-600 hover:bg-slate-50')}><CalendarDays className="h-5 w-5"/>Calendar Generator</button>
  </div>
  {activeTab==='artwork'&&<>
  <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,.9fr)]">
   <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div><label className="text-xs font-bold uppercase tracking-wide text-slate-600">Campaign type</label><div className="mt-2 grid grid-cols-3 gap-2">{([{id:'intake',label:'Upcoming intake'},{id:'course',label:'Course promotion'},{id:'general',label:'Announcement'}] as const).map(item=><button key={item.id} type="button" onClick={()=>{setCampaign(item.id);if(item.id==='course')setTitle('COURSE ENROLMENT OPEN');if(item.id==='general')setTitle('NAVSTAR DIGITAL HUB ANNOUNCEMENT');if(item.id==='intake'&&intake?.name)setTitle(intake.name.toUpperCase());}} className={'rounded-xl border px-3 py-3 text-xs font-extrabold '+(campaign===item.id?'border-blue-700 bg-blue-50 text-blue-900':'border-slate-200 text-slate-600')}>{item.label}</button>)}</div></div>
    <div><label className="text-xs font-bold uppercase tracking-wide text-slate-600">Artwork format</label><div className="mt-2 grid grid-cols-2 gap-2">{([{id:'poster',label:'A4 portrait poster · print 300 DPI'},{id:'banner',label:'Landscape banner · Facebook'}] as const).map(item=><button key={item.id} type="button" onClick={()=>setFormat(item.id)} className={'rounded-xl border px-3 py-3 text-sm font-bold '+(format===item.id?'border-emerald-700 bg-emerald-50 text-emerald-900':'border-slate-200 text-slate-600')}>{item.label}</button>)}</div></div>
    <div><label className="text-xs font-bold text-slate-700">Main headline</label><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={90} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"/></div>
    <div><label className="text-xs font-bold text-slate-700">Supporting message</label><textarea value={subtitle} onChange={e=>setSubtitle(e.target.value)} rows={2} maxLength={220} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"/></div>
    <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-bold text-slate-700">Design theme</label><select value={designStyle} onChange={e=>setDesignStyle(e.target.value as DesignStyle)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"><option value="navstar">Navstar blue · green · gold</option><option value="emerald">Emerald academic</option><option value="midnight">Midnight technology</option><option value="gold">Premium gold</option></select></div><div><label className="text-xs font-bold text-slate-700">Accent colour</label><div className="mt-1 flex h-11 items-center gap-3 rounded-xl border border-slate-300 px-3"><input aria-label="Choose poster accent colour" type="color" value={accentColor} onChange={e=>setAccentColor(e.target.value)} className="h-8 w-12 cursor-pointer border-0 bg-transparent"/><span className="text-xs font-semibold uppercase text-slate-700">{accentColor}</span></div></div></div>
    <div><label className="text-xs font-bold text-slate-700">Call-to-action text</label><input value={customCta} onChange={e=>setCustomCta(e.target.value)} maxLength={40} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900"/></div>
    <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700"><label className="flex items-center gap-2"><input type="checkbox" checked={showCourseFees} onChange={e=>setShowCourseFees(e.target.checked)}/>Show course fees</label><label className="flex items-center gap-2"><input type="checkbox" checked={showCourseDurations} onChange={e=>setShowCourseDurations(e.target.checked)}/>Show durations</label></div>
    {campaign==='intake'&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"><p className="font-extrabold">Live intake record</p><p className="mt-1">{intake?.name||'No upcoming intake configured'} · {dateLabel(intake?.enrollmentOpen)} – {dateLabel(intake?.enrollmentClose)}</p><p className="mt-1 text-xs">Dates are read from the published intake settings. Update Admin → Settings → Academic Intakes if they are incorrect.</p></div>}
    {campaign==='course'&&<div><label className="text-xs font-bold text-slate-700">Select courses to feature</label><div className="mt-2 grid max-h-52 gap-2 overflow-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2">{courses.map(course=><label key={course.id} className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={selectedIds.includes(course.id)} onChange={e=>setSelectedIds(old=>e.target.checked?[...old,course.id]:old.filter(id=>id!==course.id))}/>{course.title}</label>)}</div></div>}
    {campaign==='general'&&<div><label className="text-xs font-bold text-slate-700">Announcement details</label><textarea value={extra} onChange={e=>setExtra(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"/></div>}
    <div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600"><strong>Included in the design:</strong> Navstar Digital Hub, HOME OF TECHNOCRATS, official contacts, website, application steps, relevant dates, selected course details and Generated by Navstar Systems watermark.</div>
    <button type="button" onClick={()=>void generate()} disabled={busy||!title.trim()||(campaign==='intake'&&!intake?.name)||(campaign==='course'&&!chosen.length)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-800 px-5 py-3 text-sm font-extrabold text-white hover:bg-blue-700 disabled:opacity-50">{busy?<><LoaderCircle className="h-4 w-4 animate-spin"/>Generating with Navstar AI…</>:<><WandSparkles className="h-4 w-4"/>Generate {format==='poster'?'JPG poster':'JPG banner'}</>}</button>
    {progress&&<p role="status" className="text-xs text-emerald-700">{progress}</p>}{error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p>}
   </section>
   <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><ImagePlus className="h-5 w-5 text-blue-800"/><h3 className="font-extrabold text-slate-900">Live preview</h3></div>{finalImage?<><div className="mt-4 grid gap-4">{(finalImages.length?finalImages:[finalImage]).map((url,index)=><article key={url} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2"><div className="mb-2 flex items-center justify-between px-1"><strong className="text-xs text-slate-800">Navstar design {index+1} of 3</strong><span className="text-[10px] font-bold uppercase text-emerald-700">{format==='poster'?'A4 · 300 DPI':'1920 × 1080'}</span></div><img src={url} alt={'Navstar campaign design '+(index+1)} className="max-h-[580px] w-full rounded-lg object-contain"/><button type="button" onClick={()=>save(url,index)} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-3 py-2.5 text-xs font-bold text-white"><Download className="h-4 w-4"/>Download design {index+1} JPG</button></article>)}</div><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={()=>finalImages.forEach((url,index)=>window.setTimeout(()=>save(url,index),index*350))} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-800 px-3 py-3 text-sm font-bold text-white"><Download className="h-4 w-4"/>Download all 3</button><button type="button" onClick={()=>void share()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-3 text-sm font-bold text-white"><Share2 className="h-4 w-4"/>Share first design</button></div></>:<div className="mt-4 flex min-h-[420px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-center"><Megaphone className="h-12 w-12 text-slate-300"/><p className="mt-4 font-bold text-slate-700">Your campaign artwork will appear here</p><p className="mt-1 text-xs text-slate-500">Choose your campaign details and generate a unique AI-designed JPG. After generation, edits to the text, theme, accent colour and course details refresh all three previews automatically.</p></div>}</section>
  </div>
  </>}
  {activeTab==='artwork'&&<div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-5 text-blue-950"><strong>Publishing reminder:</strong> Always confirm the upcoming intake dates, course fees and available places in the admin records before sharing an advert. AI creates the artwork background; Navstar's system adds the actual approved text and watermark for accuracy.</div>}
    {activeTab==='calendar'&&<section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><CalendarDays className="h-6 w-6"/></div><div><h3 className="text-lg font-black text-slate-950">Navstar annual calendar generator</h3><p className="mt-1 text-xs text-slate-500">Generate a complete 12-month A4 landscape calendar with Navstar branding.</p></div></div><div className="mt-4 flex flex-wrap items-center gap-3"><label htmlFor="campaign-calendar-year" className="text-sm font-bold text-slate-700">Select year</label><select id="campaign-calendar-year" value={calendarYear} onChange={e=>setCalendarYear(Number(e.target.value) as number)} className="h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900">{Array.from({length:16},(_,i)=>2020+i).map(year=><option key={year} value={year}>{year}</option>)}</select><button type="button" disabled={calendarBusy} onClick={()=>{setCalendarBusy(true);void downloadNavstarAcademicCalendarPdf(calendarYear,intake?[{date:intake.enrollmentOpen,label:'Enrollment opens'},{date:intake.enrollmentClose,label:'Application deadline'},...(intake.trainingStart?[{date:intake.trainingStart,label:'Training begins'}]:[]),...(intake.trainingEnd?[{date:intake.trainingEnd,label:'Training ends'}]:[])].filter(event=>Boolean(event.date)):[],undefined,courses).catch(cause=>setError(cause instanceof Error?cause.message:'Calendar generation failed.')).finally(()=>setCalendarBusy(false));}} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50">{calendarBusy?<><LoaderCircle className="h-4 w-4 animate-spin"/>Generating…</>:<><Download className="h-4 w-4"/>Generate {calendarYear} Calendar PDF</>}</button></div><p className="mt-3 text-xs text-slate-500">Includes all twelve months, Monday-to-Sunday weeks, weekends, fixed-date Kenyan public holidays and “Generated by Navstar Systems” on every page.</p></section>}
 </div>;
}
