import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileText, LoaderCircle, Sparkles } from 'lucide-react';
import { INITIAL_COURSES } from '@/data/courses';
import type { Course } from '@/types';
import { downloadNavstarCourseBookletPdf } from '@/lib/receipt-pdf';

export function CourseBookletPage() {
  const [courses,setCourses]=useState<Course[]>(INITIAL_COURSES);
  const [loading,setLoading]=useState(true);
  const [generating,setGenerating]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    fetch('/api/courses',{cache:'no-store'}).then(async response=>response.ok?response.json() as Promise<{courses?:Course[]}>:null)
      .then(result=>{if(active&&result?.courses?.length){const known=new Set(INITIAL_COURSES.map(item=>item.id));if(result.courses.some(item=>known.has(item.id)))setCourses(result.courses.map(item=>({...item,image:item.image||INITIAL_COURSES.find(fallback=>fallback.id===item.id)?.image||''})));}})
      .catch(()=>{if(active)setError('The live catalogue could not be refreshed. Showing the latest available catalogue on this page.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  const download=async()=>{
    setGenerating(true);setError('');
    try{await downloadNavstarCourseBookletPdf(courses);}
    catch(cause){setError(cause instanceof Error?cause.message:'The course booklet could not be generated. Please try again.');}
    finally{setGenerating(false);}
  };
  const coverCourse=courses.find(course=>course.image)||courses[0];
  return <main className="min-h-screen bg-slate-50 pb-16">
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#061b3b] via-[#104477] to-[#087b70] px-4 py-10 text-white sm:py-14">
      <div className="absolute -right-20 -top-28 h-96 w-96 rounded-full border-[42px] border-white/5"/><div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-emerald-300/10 blur-3xl"/>
      <div className="relative mx-auto max-w-6xl">
        <Link to="/courses" className="inline-flex items-center gap-2 text-xs font-bold text-cyan-100 hover:text-white"><ArrowLeft className="h-4 w-4"/>Back to courses</Link>
        <div className="mt-6 grid items-center gap-8 md:grid-cols-[1.15fr_.85fr]">
          <div className="max-w-2xl"><p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[.22em] text-amber-300"><Sparkles className="h-4 w-4"/> Navstar Learning Academy</p><h1 className="mt-3 text-3xl font-black sm:text-5xl">Official Course Booklet</h1><p className="mt-4 text-sm leading-7 text-blue-100">Explore practical digital skills and technology programmes in one beautifully presented catalogue. Course photographs, descriptions, duration and current published fees are included in the downloadable booklet.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-bold text-blue-100"><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">{courses.length} published programmes</span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">Branded A4 PDF</span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">{loading?'Refreshing catalogue…':'Live catalogue loaded'}</span></div>
            <button type="button" onClick={()=>void download()} disabled={generating||loading||!courses.length} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-extrabold text-blue-950 shadow-lg hover:bg-amber-200 disabled:opacity-60">{generating?<><LoaderCircle className="h-4 w-4 animate-spin"/>Preparing PDF…</>:<><Download className="h-4 w-4"/>Download Course Booklet PDF</>}</button>
          </div>
          <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border border-white/25 bg-slate-900 shadow-2xl">
            {coverCourse?.image?<img src={coverCourse.image} alt="Navstar course booklet cover" className="absolute inset-0 h-full w-full object-cover opacity-65"/>:<div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-blue-800 to-emerald-800"/>}
            <div className="absolute inset-0 bg-gradient-to-t from-[#03152e] via-[#06264c]/65 to-[#06264c]/15"/>
            <div className="relative flex min-h-[390px] flex-col justify-between p-6"><div className="flex items-start justify-between gap-3"><img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-16 w-24 rounded-xl bg-white p-1 object-contain"/><span className="rounded-full border border-amber-200/50 bg-amber-300/20 px-3 py-1.5 text-[9px] font-black tracking-widest text-amber-100">OFFICIAL EDITION</span></div>
              <div><p className="text-xs font-black uppercase tracking-[.22em] text-emerald-200">Home of Technocrats</p><h2 className="mt-2 text-3xl font-black leading-tight">COURSE<br/>CATALOGUE</h2><p className="mt-3 max-w-[240px] text-xs leading-5 text-blue-100">Technology · Programming · Creativity · Digital Services</p><div className="mt-6 flex items-center justify-between border-t border-white/25 pt-4"><span className="text-[10px] font-bold tracking-wider text-white">Navstar Digital Hub</span><span className="text-[9px] font-bold text-amber-200">GENERATED BY NAVSTAR SYSTEMS</span></div></div>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-4 py-8">
      {error&&<p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      <div className="mb-5 flex items-center justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.18em] text-emerald-700">Inside the booklet</p><h2 className="mt-1 text-xl font-black text-slate-950">Programmes included</h2><p className="mt-1 text-xs text-slate-500">Course images and details follow the published catalogue.</p></div><Link to="/courses" className="text-sm font-bold text-blue-800 hover:underline">View courses</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map(course=><article key={course.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
          <div className="relative h-44 overflow-hidden bg-gradient-to-br from-blue-950 to-emerald-800"><img src={course.image||'/Navstar_Official_Logo.jpg'} alt={course.title+' course photograph'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/><span className="absolute bottom-3 left-3 rounded-full border border-white/30 bg-blue-950/75 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur">{course.category||'Programme'}</span></div>
          <div className="p-4"><h3 className="font-extrabold text-slate-950">{course.title}</h3><p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-600">{course.description}</p><div className="mt-3 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs"><span className="font-semibold text-slate-500">{course.duration||'Duration TBC'}</span><span className="font-extrabold text-blue-900">{Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE',{maximumFractionDigits:2}):'Fee TBC'}</span></div></div>
        </article>)}
      </div>
      <div className="mt-8 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-800"/><div><h3 className="font-bold text-blue-950">Always current</h3><p className="mt-1 text-sm leading-6 text-slate-600">The PDF is generated at download time, so course names, descriptions, images, fees and durations follow the catalogue currently published by Navstar. Confirm intake dates and final admission requirements on the website.</p></div></div></div>
    </section>
  </main>;
}
