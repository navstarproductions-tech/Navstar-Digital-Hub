import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Clock3, GraduationCap, Search, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import { INITIAL_COURSES } from '@/data/courses';
import { courseImageForTitle } from '@/data/course-images';
import type { Course } from '@/types';
import { CourseEnrollmentAction } from '@/components/CourseEnrollmentAction';
import { IntakeCountdown } from '@/components/IntakeCountdown';

type Intake = {
  name?: string;
  enrollmentOpen?: string;
  enrollmentClose?: string;
  trainingStart?: string;
  trainingEnd?: string;
  graduationDate?: string;
  notice?: string;
  status: 'open' | 'upcoming' | 'closed' | 'not-configured';
} | null;

function formatFee(price: number) {
  return Number(price) > 0
    ? `KSh ${Number(price).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
    : 'Fee to be confirmed';
}

export function CoursesPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Programmes');
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES.map(course => ({
    ...course,
    image: courseImageForTitle(course.title) || course.image,
  })));
  const [intake, setIntake] = useState<Intake>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/intake', { cache: 'no-store' })
      .then(async response => response.ok ? response.json() as Promise<{ intake?: Intake }> : null)
      .then(result => { if (active) setIntake(result?.intake || null); })
      .catch(() => { if (active) setIntake(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/courses', { cache: 'no-store' })
      .then(async response => response.ok ? response.json() as Promise<{ courses?: Course[] }> : null)
      .then(result => {
        if (active && result?.courses?.length) {
          setCourses(result.courses.map(course => ({
            ...course,
            image: courseImageForTitle(course.title) || course.image || '/Navstar_Official_Logo.jpg',
          })));
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => [
    'All Programmes',
    ...Array.from(new Set(courses.map(course => course.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
  ], [courses]);

  const filteredCourses = useMemo(() => {
    const term = search.trim().toLowerCase();
    return courses.filter(course => {
      const matchesCategory = category === 'All Programmes' || course.category === category;
      const matchesSearch = !term || [
        course.title, course.description, course.category, course.level || '', course.duration,
      ].some(value => String(value || '').toLowerCase().includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [courses, search, category]);

  return (
    <main className="min-h-screen overflow-hidden bg-[#050d1b] pb-20 text-white">
      <section className="relative isolate overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#06142b] via-[#0c2d55] to-[#06483f]">
        <div className="pointer-events-none absolute -left-28 -top-24 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"/>
        <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl"/>
        <div className="relative mx-auto grid max-w-7xl gap-7 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(330px,390px)] lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.2em] text-emerald-200">
              <Sparkles className="h-3.5 w-3.5"/> Navstar Learning Academy
            </div>
            <h1 className="mt-4 font-[Abril_Fatface] text-4xl leading-tight tracking-tight sm:text-5xl lg:text-6xl">Discover your next skill.</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">Practical training in computing, programming, creative technology and digital solutions — designed to help you build skills you can use.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#course-list" className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-extrabold text-blue-950 shadow-lg shadow-amber-950/20 transition hover:bg-amber-200">Explore programmes <ArrowRight className="h-4 w-4"/></a>
              <a href="https://student.navstardigitalhub.co.ke/" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"><GraduationCap className="h-4 w-4"/> Student Portal</a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-blue-100">
              <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-emerald-300"/> {courses.length} programmes</span>
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-300"/> Secure admissions</span>
              <span className="inline-flex items-center gap-2"><Award className="h-4 w-4 text-emerald-300"/> Practical learning</span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-3 shadow-2xl shadow-black/25 backdrop-blur-xl sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-emerald-300">Admissions calendar</p><p className="mt-1 text-sm font-bold text-white">Intake status & countdown</p></div>
              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-200">Live</span>
            </div>
            <IntakeCountdown intake={intake}/>
          </div>
        </div>
      </section>

      <section id="course-list" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-9 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.22em] text-emerald-300">Find your programme</p>
            <h2 className="mt-2 font-[DM_Serif_Display] text-3xl text-white sm:text-4xl">Explore our courses</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Browse the catalogue, compare course details and choose the programme that matches your goals.</p>
          </div>
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search courses and skills..." aria-label="Search courses" className="h-12 w-full rounded-xl border border-white/10 bg-slate-900/80 pl-11 pr-4 text-sm text-white shadow-lg outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:ring-4 focus:ring-emerald-400/10"/>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[.18em] text-slate-500"><SlidersHorizontal className="h-3.5 w-3.5"/> Filter</span>
          {categories.map(filter => <button key={filter} type="button" onClick={() => setCategory(filter)} aria-pressed={category === filter} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${category === filter ? 'border-emerald-300/40 bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-950/20' : 'border-white/10 bg-white/5 text-slate-300 hover:border-emerald-300/30 hover:bg-white/10 hover:text-white'}`}>{filter}</button>)}
          <span className="ml-auto text-xs font-semibold text-slate-500">{filteredCourses.length} {filteredCourses.length === 1 ? 'programme' : 'programmes'} found</span>
        </div>

        {filteredCourses.length > 0 ? <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredCourses.map(course => <article key={course.id} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#11243d] to-[#0a1729] shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-emerald-300/30 hover:shadow-2xl hover:shadow-emerald-950/20">
            <div className="relative h-48 overflow-hidden bg-slate-900 sm:h-52">
              <img src={course.image || '/Navstar_Official_Logo.jpg'} alt={course.title + ' course photograph'} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105"/>
              <div className="absolute inset-0 bg-gradient-to-t from-[#071426] via-transparent to-slate-950/10"/>
              <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-slate-950/65 px-3 py-1.5 text-[10px] font-bold text-white backdrop-blur">{course.level || 'Professional'}</span>
              <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200/20 bg-emerald-400/15 px-3 py-1.5 text-[10px] font-bold text-emerald-100 backdrop-blur"><Clock3 className="h-3 w-3"/>{course.duration || 'Duration to be confirmed'}</span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-[10px] font-black uppercase tracking-[.18em] text-emerald-300">{course.category || 'Professional training'}</p>
              <h3 className="mt-2 text-lg font-extrabold leading-snug text-white">{course.title}</h3>
              <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-400">{course.description || 'Practical training to strengthen your digital and technology skills.'}</p>
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/10 pt-5 mt-5">
                <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Training fee</p><p className="mt-1 text-xl font-black text-amber-300">{formatFee(course.price)}</p></div>
                <div className="w-32 shrink-0"><CourseEnrollmentAction courseId={course.id} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 px-3 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-950/20 transition hover:from-emerald-400 hover:to-blue-500"/></div>
              </div>
            </div>
          </article>)}
        </div> : <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/60 px-6 py-14 text-center"><Search className="mx-auto h-8 w-8 text-slate-600"/><h3 className="mt-3 text-lg font-extrabold text-white">No programmes found</h3><p className="mt-1 text-sm text-slate-400">Try another search term or category.</p><button type="button" onClick={() => { setSearch(''); setCategory('All Programmes'); }} className="mt-4 rounded-lg bg-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950">Clear filters</button></div>}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 rounded-3xl border border-emerald-300/15 bg-gradient-to-r from-blue-950 via-[#0d3151] to-emerald-950 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="max-w-2xl"><p className="text-[10px] font-black uppercase tracking-[.2em] text-amber-300">Ready to begin?</p><h2 className="mt-2 font-[DM_Serif_Display] text-2xl text-white sm:text-3xl">Your next chapter starts here.</h2><p className="mt-2 text-sm leading-6 text-blue-100">Need help choosing a course? Speak with the Navstar team before starting your application.</p></div>
          <a href="https://wa.me/254797688576?text=Hello%20Navstar%20Digital%20Hub%2C%20please%20help%20me%20choose%20a%20course." target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-extrabold text-blue-950 transition hover:bg-amber-200">Talk to Navstar <ArrowRight className="h-4 w-4"/></a>
        </div>
      </section>
    </main>
  );
}
