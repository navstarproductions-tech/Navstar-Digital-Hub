import { useEffect, useState } from 'react';
import { CalendarDays, ChevronDown, Download, LoaderCircle, Sparkles, X } from 'lucide-react';
import { downloadNavstarAcademicCalendarPdf } from '@/lib/receipt-pdf';
import { INITIAL_COURSES } from '@/data/courses';
import type { Course } from '@/types';

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const YEARS=Array.from({length:16},(_,i)=>2020+i);
export function AcademicCalendarPage(){
 const [year,setYear]=useState(2027);
 const [selectorOpen,setSelectorOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [events,setEvents]=useState<Array<{date:string;label:string}>>([]);
 const [coverImages,setCoverImages]=useState<string[]>([]);
 const [courses,setCourses]=useState<Course[]>(INITIAL_COURSES);
 useEffect(()=>{let active=true;fetch('/api/courses',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(result=>{if(!active)return;const images=Array.isArray(result?.courses)?result.courses.map((course:{image?:string})=>course.image).filter((image):image is string=>Boolean(image)):[];setCoverImages(images);if(Array.isArray(result?.courses)&&result.courses.length)setCourses(result.courses as Course[]);}).catch(()=>undefined);return()=>{active=false;};},[]);
 useEffect(()=>{let active=true;fetch('/api/intake',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(result=>{if(!active)return;const intake=result?.intake;if(!intake||!['open','upcoming'].includes(String(intake.status)))return;const list=[['enrollmentOpen','Enrollment opens'],['enrollmentClose','Application deadline'],['trainingStart','Training begins'],['trainingEnd','Training ends'],['graduationDate','Graduation']] as const;setEvents(list.filter(([key])=>intake[key]).map(([key,label])=>({date:String(intake[key]),label})));}).catch(()=>undefined);return()=>{active=false;};},[]);
 const generate=async()=>{setBusy(true);setError('');try{await downloadNavstarAcademicCalendarPdf(year,events,undefined,courses);}catch(cause){setError(cause instanceof Error?cause.message:'The calendar could not be generated.');}finally{setBusy(false);}};
 return <main className="min-h-screen bg-slate-50 pb-16">
  <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#061b3b] via-[#104477] to-[#087b70] px-4 py-12 text-white sm:py-16">
   <div className="absolute -right-12 -top-20 h-80 w-80 rounded-full border-[35px] border-white/5"/><div className="absolute -bottom-28 right-1/4 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl"/>
   <div className="relative mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[1.3fr_.7fr]">
    <div><p className="text-xs font-black uppercase tracking-[.22em] text-amber-300">Navstar Digital Hub · Official Resources</p><h1 className="mt-3 text-3xl font-black sm:text-5xl">Annual Calendar Collection</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-blue-100">A beautifully arranged yearly calendar with all twelve months, Kenyan fixed-date public holidays and published Navstar intake milestones. Select a year and create your branded A4 landscape PDF.</p>
     <button type="button" onClick={()=>setSelectorOpen(true)} className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-amber-200/60 bg-amber-300 px-5 py-3.5 text-sm font-black text-blue-950 shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-amber-200"><CalendarDays className="h-5 w-5"/>Choose calendar year <ChevronDown className="h-4 w-4"/></button>
    </div>
    <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-br from-white/15 to-white/5 p-5 shadow-2xl backdrop-blur">
     <img src={coverImages[0]||"/Navstar_Official_Logo.jpg"} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-30"/>
    <div className="absolute inset-0 bg-gradient-to-br from-[#061b3b]/80 via-[#104477]/75 to-[#087b70]/85"/>
    <div className="absolute inset-0 opacity-15" style={{backgroundImage:"url('/Navstar_Official_Logo.jpg')",backgroundPosition:'center',backgroundRepeat:'no-repeat',backgroundSize:'85%'}}/>
     <div className="relative"><div className="flex items-center justify-between"><img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-14 w-20 rounded-lg bg-white/95 object-contain p-1"/><span className="rounded-full border border-amber-200/50 bg-amber-300/15 px-3 py-1 text-[10px] font-black tracking-widest text-amber-200">YEAR EDITION</span></div><p className="mt-8 text-xs font-bold uppercase tracking-[.25em] text-emerald-200">Plan · Learn · Achieve</p><p className="mt-1 text-6xl font-black tracking-tight">{year}</p><div className="mt-5 grid grid-cols-4 gap-2">{MONTHS.slice(0,8).map((m,i)=><span key={m} className="rounded-lg border border-white/15 bg-white/10 px-1 py-2 text-center text-[9px] font-bold">{m.slice(0,3).toUpperCase()}</span>)}</div><p className="mt-5 text-[10px] font-bold tracking-[.18em] text-amber-200">GENERATED BY NAVSTAR SYSTEMS</p></div>
    </div>
   </div>
  </section>
  <section className="mx-auto max-w-6xl px-4 py-9">
   <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.18em] text-emerald-700">Inside the calendar</p><h2 className="mt-1 text-2xl font-black text-slate-950">{year} monthly collection</h2><p className="mt-1 text-sm text-slate-500">Twelve designed monthly panels · Monday-first layout</p></div><button type="button" onClick={()=>setSelectorOpen(true)} className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-bold text-blue-900 shadow-sm hover:bg-blue-50">Change year</button></div>
   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{MONTHS.map((month,index)=>{const course=courses[index%Math.max(courses.length,1)];const start=new Date(year,index,1);const count=new Date(year,index+1,0).getDate();return <article key={month} className="group relative isolate min-h-44 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-[#09254b] via-[#12527a] to-[#087b70] p-4 text-white shadow-md transition hover:-translate-y-1 hover:shadow-xl">
    <div className="absolute -right-5 -top-7 h-36 w-36 rounded-full border-[18px] border-white/10"/><img src="/Navstar_Official_Logo.jpg" alt="" aria-hidden="true" className="absolute -bottom-2 -right-2 h-28 w-36 object-contain opacity-[.12]"/>
    <div className="relative flex items-start justify-between"><span className="rounded-lg bg-amber-300 px-2.5 py-1 text-[10px] font-black tracking-widest text-blue-950">{String(index+1).padStart(2,'0')} / 12</span><CalendarDays className="h-5 w-5 text-emerald-200"/></div>
    <h3 className="relative mt-5 text-2xl font-black">{month}</h3><p className="relative mt-1 text-xs font-semibold text-blue-100">{year} · {new Intl.DateTimeFormat('en-KE',{weekday:'long'}).format(start)} start</p>
    <div className="relative mt-4 rounded-xl border border-white/15 bg-white/10 p-3"><p className="text-[9px] font-black uppercase tracking-widest text-amber-200">Course focus of the month</p><p className="mt-1 text-sm font-extrabold">{course?.title||"Digital Skills & Technology"}</p><p className="mt-1 text-[10px] leading-4 text-blue-100">{course?.duration||"Practical training"} · {Number(course?.price)>0?"KSh "+Number(course.price).toLocaleString("en-KE"):"Fee confirmed on course page"}</p></div><div className="relative mt-3 flex items-center justify-between border-t border-white/20 pt-3 text-[10px] font-bold uppercase tracking-wider text-emerald-100"><span>{count} days</span><span>Navstar Edition</span></div>
   </article>})}</div>
   <div className="mt-7 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:flex sm:items-center sm:justify-between"><div><h3 className="font-black text-slate-950">Create your {year} PDF</h3><p className="mt-1 text-sm text-slate-500">Designed cover · 12 detailed month pages · monthly course focus · fees · Kenyan holidays · intake dates</p></div><button type="button" onClick={()=>void generate()} disabled={busy} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-800 px-5 py-3 text-sm font-extrabold text-white hover:bg-blue-700 disabled:opacity-60 sm:mt-0 sm:w-auto">{busy?<><LoaderCircle className="h-4 w-4 animate-spin"/>Preparing {year}…</>:<><Download className="h-4 w-4"/>Download {year} Calendar PDF</>}</button></div>
   {error&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </section>
  {selectorOpen&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="calendar-year-title" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectorOpen(false);}}>
   <div className="w-full max-w-md animate-in fade-in zoom-in-95 rounded-3xl border border-white/20 bg-white p-6 shadow-2xl duration-200">
    <div className="flex items-start justify-between"><div><span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-emerald-700"><Sparkles className="h-4 w-4"/> Calendar selection</span><h2 id="calendar-year-title" className="mt-2 text-2xl font-black text-slate-950">Choose a year</h2><p className="mt-1 text-sm text-slate-500">Select the calendar edition to preview and download.</p></div><button type="button" onClick={()=>setSelectorOpen(false)} aria-label="Close year selector" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5"/></button></div>
    <label htmlFor="calendar-year-select" className="mt-6 block text-xs font-bold uppercase tracking-wider text-slate-600">Calendar year</label><select id="calendar-year-select" value={year} onChange={e=>setYear(Number(e.target.value) as number)} className="mt-2 h-14 w-full rounded-xl border-2 border-blue-200 bg-blue-50 px-4 text-lg font-black text-blue-950 outline-none focus:border-blue-700">{YEARS.map(y=><option key={y} value={y}>{y} Calendar</option>)}</select>
    <div className="mt-5 grid grid-cols-2 gap-3">{YEARS.map(y=><button key={y} type="button" onClick={()=>setYear(y)} className={'rounded-xl border p-3 text-left '+(year===y?'border-emerald-600 bg-emerald-50 text-emerald-950':'border-slate-200 bg-slate-50 text-slate-700')}><span className="block text-xl font-black">{y}</span><span className="mt-1 block text-[10px] font-bold uppercase tracking-wider">12 month pages</span></button>)}</div>
    <button type="button" onClick={()=>setSelectorOpen(false)} className="mt-6 w-full rounded-xl bg-blue-900 px-4 py-3 font-extrabold text-white hover:bg-blue-800">Continue with {year}</button>
   </div>
  </div>}
 </main>;
}
