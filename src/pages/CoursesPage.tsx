import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock3, GraduationCap, Search, ShieldCheck, Sparkles, SlidersHorizontal, Wallet } from 'lucide-react';
import { INITIAL_COURSES } from '@/data/courses';
import type { Course } from '@/types';
import { CourseEnrollmentAction } from '@/components/CourseEnrollmentAction';
import { IntakeCountdown } from '@/components/IntakeCountdown';

type CategoryFilter = 'All Programmes' | 'Computer School' | 'Professional' | 'Cyber Services';

const FILTERS: CategoryFilter[] = ['All Programmes', 'Computer School', 'Professional', 'Cyber Services'];

function formatFee(price: number) {
  return Number(price) > 0
    ? `KSh ${Number(price).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
    : 'Fee to be confirmed';
}

export function CoursesPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All Programmes');
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [intake, setIntake] = useState<{name:string; enrollmentOpen:string; enrollmentClose:string; trainingStart?:string; trainingEnd?:string; graduationDate?:string; notice?:string; status:'open'|'upcoming'|'closed'|'not-configured'} | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/intake')
      .then(async response => response.ok ? response.json() as Promise<{intake?: typeof intake}> : null)
      .then(result => { if (active) setIntake(result?.intake || null); })
      .catch(() => { if (active) setIntake(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/courses')
      .then(async response => response.ok ? response.json() as Promise<{ courses?: Course[] }> : null)
      .then(result => {
        if (active && result?.courses?.length) {
          const catalogueIds = new Set(INITIAL_COURSES.map(course => course.id));
          const hasKnownCatalogue = result.courses.some(course => catalogueIds.has(course.id));
          setCourses(hasKnownCatalogue ? result.courses : INITIAL_COURSES);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const filteredCourses = useMemo(() => {
    const term = search.trim().toLowerCase();
    return courses.filter(course => {
      const matchesCategory = category === 'All Programmes' || course.category === category;
      const matchesSearch = !term || [
        course.title, course.description, course.category, course.level || '',
      ].some(value => value.toLowerCase().includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [courses, search, category]);

  const counts = useMemo(() => ({
    total: courses.length,
    beginner: courses.filter(course => course.level === 'Beginner').length,
    categories: new Set(courses.map(course => course.category)).size,
  }), [courses]);

  return (
    <main className="min-h-screen bg-[#f4f7fc] pb-16">
      <section className="relative isolate overflow-hidden bg-[#07172f] text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_8%_18%,rgba(37,99,235,.48),transparent_42%),radial-gradient(ellipse_at_90%_75%,rgba(6,182,212,.25),transparent_42%)]" />
        <div className="absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full border border-cyan-300/10" />
        <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-9 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-[.22em] text-cyan-200"><GraduationCap className="h-4 w-4" /> Navstar Learning Academy</p>
              <h1 className="mt-5 max-w-2xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Learn skills.<br /><span className="bg-gradient-to-r from-cyan-300 via-sky-200 to-emerald-300 bg-clip-text text-transparent">Build your future.</span></h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">Explore practical technology and digital-skills programmes designed to help you learn, create and innovate in a changing digital world.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#course-list" className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-cyan-950/20 transition hover:-translate-y-0.5 hover:bg-cyan-300">Explore programmes <ArrowRight className="h-4 w-4" /></a>
                <Link to="/portals/student" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">Student Gateway</Link>
              </div>
              <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/[.06] p-3"><p className="text-2xl font-black text-white">{counts.total}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-blue-200">Programmes</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/[.06] p-3"><p className="text-2xl font-black text-white">{counts.categories}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-blue-200">Study areas</p></div>
                <div className="rounded-2xl border border-white/10 bg-white/[.06] p-3"><p className="text-2xl font-black text-white">{counts.beginner}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-blue-200">Beginner friendly</p></div>
              </div>
            </div>
            <div className="space-y-3">
              <IntakeCountdown intake={intake} />
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-300/10 px-4 py-3 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-4 w-4 shrink-0" /> Flexible fee payment options available</div>
            </div>
          </div>
        </div>
      </section>

      <section id="course-list" className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[.2em] text-blue-700">Find your next skill</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Explore our programmes</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Compare course areas, study levels, durations and fees. Select a programme to begin your enrolment when applications are open.</p>
          </div>
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by course or skill..." aria-label="Search courses" className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"><SlidersHorizontal className="h-3.5 w-3.5" /> Filter</span>
          {FILTERS.map(filter => <button key={filter} type="button" onClick={() => setCategory(filter)} aria-pressed={category === filter} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${category === filter ? 'border-blue-700 bg-blue-700 text-white shadow-md shadow-blue-900/15' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}>{filter}</button>)}
          <span className="ml-auto text-xs font-semibold text-slate-500">{filteredCourses.length} {filteredCourses.length === 1 ? 'programme' : 'programmes'} found</span>
        </div>

        {filteredCourses.length > 0 ? <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filteredCourses.map((course, index) => <article key={course.id} className="group flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-slate-200/90 bg-white shadow-[0_5px_24px_rgba(15,23,42,.045)] transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_18px_45px_rgba(30,64,175,.13)]">
            <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-blue-100 via-cyan-50 to-emerald-100">
              {course.image ? <img src={course.image} alt={course.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" /> : <div className="flex h-full items-center justify-center"><BookOpen className="h-12 w-12 text-blue-500" /></div>}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/5 to-transparent" />
              <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-slate-950/65 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">{course.category}</span>
              <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 text-xs font-bold text-white"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> {course.level || 'Professional'}</span>
              <span className="absolute bottom-4 right-4 rounded-full bg-white/90 px-3 py-1 text-[10px] font-black text-slate-800">#{String(index + 1).padStart(2, '0')}</span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <h3 className="text-xl font-black leading-snug tracking-tight text-slate-950">{course.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">{course.description}</p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500"><Clock3 className="h-3.5 w-3.5 text-blue-700" /> Duration</p><p className="mt-1.5 text-sm font-extrabold text-slate-900">{course.duration || 'To be confirmed'}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500"><Wallet className="h-3.5 w-3.5 text-blue-700" /> Course fee</p><p className="mt-1.5 text-sm font-extrabold text-slate-900">{formatFee(course.price)}</p></div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Certificate on successful completion</div>
              <div className="mt-5 border-t border-slate-100 pt-4"><CourseEnrollmentAction courseId={course.id} /></div>
            </div>
          </article>)}
        </div> : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><Search className="mx-auto h-9 w-9 text-slate-300" /><h3 className="mt-4 text-lg font-extrabold text-slate-900">No programmes found</h3><p className="mt-1 text-sm text-slate-500">Try another search term or select a different study area.</p><button type="button" onClick={() => { setSearch(''); setCategory('All Programmes'); }} className="mt-4 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800">Clear filters</button></div>}

        <div className="mt-10 grid gap-4 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-cyan-50 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
          <div className="flex items-start gap-3"><span className="rounded-xl bg-white p-3 text-blue-700 shadow-sm"><GraduationCap className="h-5 w-5" /></span><div><h3 className="font-extrabold text-slate-950">Learn, create and innovate</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Successful learners receive a Navstar certificate upon completion of the programme and its required assessment.</p></div></div>
          <Link to="/portals/student" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-900">Student Gateway <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </main>
  );
}
