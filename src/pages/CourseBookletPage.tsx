import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileText, LoaderCircle } from 'lucide-react';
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
  return <main className="min-h-screen bg-slate-50 pb-16">
    <section className="bg-gradient-to-br from-[#061b3b] via-[#104477] to-[#087b70] px-4 py-10 text-white sm:py-14">
      <div className="mx-auto max-w-6xl">
        <Link to="/downloads" className="inline-flex items-center gap-2 text-xs font-bold text-cyan-100 hover:text-white"><ArrowLeft className="h-4 w-4"/>All downloads</Link>
        <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl"><p className="text-xs font-black uppercase tracking-[.22em] text-amber-300">Navstar Learning Academy</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Official Course Booklet</h1><p className="mt-3 text-sm leading-6 text-blue-100">Explore our current digital skills and technology programmes. This booklet is generated from the published course catalogue and includes course photographs, descriptions, duration and current fees.</p></div>
          <button type="button" onClick={()=>void download()} disabled={generating||loading||!courses.length} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-extrabold text-blue-950 shadow-lg hover:bg-amber-200 disabled:opacity-60">{generating?<><LoaderCircle className="h-4 w-4 animate-spin"/>Preparing PDF…</>:<><Download className="h-4 w-4"/>Download Course Booklet PDF</>}</button>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold text-blue-100"><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">{courses.length} published programmes</span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">A4 PDF · Two-column layout</span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-2">{loading?'Refreshing live catalogue…':'Catalogue loaded'}</span></div>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-4 py-8">
      {error&&<p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="text-xl font-black text-slate-950">Programmes included</h2><p className="mt-1 text-xs text-slate-500">The PDF uses the same live course records displayed on the Courses page.</p></div><Link to="/courses" className="text-sm font-bold text-blue-800 hover:underline">View courses</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map(course=><article key={course.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-36 overflow-hidden bg-slate-100"><img src={course.image||'/Navstar_Official_Logo.jpg'} alt={course.title+' course photograph'} loading="lazy" className="h-full w-full object-cover"/></div>
          <div className="p-4"><p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">{course.category||'Programme'}</p><h3 className="mt-1 font-extrabold text-slate-950">{course.title}</h3><p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-600">{course.description}</p><div className="mt-3 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs"><span className="font-semibold text-slate-500">{course.duration||'Duration TBC'}</span><span className="font-extrabold text-blue-900">{Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE',{maximumFractionDigits:2}):'Fee TBC'}</span></div></div>
        </article>)}
      </div>
      <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-800"/><div><h3 className="font-bold text-blue-950">Always current</h3><p className="mt-1 text-sm leading-6 text-blue-900">The booklet is generated when you download it, so course names, descriptions, images, fees and durations follow the catalogue currently published by Navstar. Confirm intake dates and final admission requirements on the website.</p></div></div></div>
    </section>
  </main>;
}
