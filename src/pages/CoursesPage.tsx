import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, Search, SlidersHorizontal } from 'lucide-react';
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
          setCourses(hasKnownCatalogue ? result.courses.map(course => ({...course, image:course.image || INITIAL_COURSES.find(item => item.id === course.id)?.image || ''})) : INITIAL_COURSES);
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


  return (
    <main className="min-h-screen bg-[#f4f7fc] pb-16">
      <section className="bg-gradient-to-r from-[#07172f] via-[#10356a] to-[#075b66] text-white">
        <div className="container mx-auto flex flex-col gap-3 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-cyan-200">Navstar Learning Academy</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Explore our courses</h1>
            <p className="mt-1 text-xs text-blue-100">Practical digital and technology skills.</p>
            <Link to="/portals/student" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-cyan-200 hover:text-white">Student Gateway <ArrowRight className="h-3 w-3" /></Link>
          </div>
          <div className="w-full md:max-w-sm"><IntakeCountdown intake={intake} /></div>
        </div>
      </section>

      <section id="course-list" className="container mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            
            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">Choose a programme</h2>
            
          </div>
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by course or skill..." aria-label="Search courses" className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"><SlidersHorizontal className="h-3.5 w-3.5" /> Filter</span>
          {FILTERS.map(filter => <button key={filter} type="button" onClick={() => setCategory(filter)} aria-pressed={category === filter} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${category === filter ? 'border-blue-700 bg-blue-700 text-white shadow-md shadow-blue-900/15' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}>{filter}</button>)}
          <span className="ml-auto text-xs font-semibold text-slate-500">{filteredCourses.length} {filteredCourses.length === 1 ? 'programme' : 'programmes'} found</span>
        </div>

        {filteredCourses.length > 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredCourses.map(course => <article key={course.id} className="group flex min-h-[172px] flex-col items-center rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md sm:min-h-[184px] sm:p-4">
            <div className="h-24 w-full overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200 sm:h-28">
              <img src={course.image || '/Navstar_Official_Logo.jpg'} alt={course.title + ' course photograph'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            </div>
            <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-extrabold leading-5 text-slate-900">{course.title}</h3>
            <p className="mt-1 text-[10px] font-semibold text-slate-500">{course.duration || 'Duration TBC'} <span className="px-1 text-slate-300">·</span> {formatFee(course.price)}</p>
            <div className="mt-auto w-full pt-3"><CourseEnrollmentAction courseId={course.id} className="inline-flex w-full items-center justify-center rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-800" /></div>
          </article>)}
        </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center"><Search className="mx-auto h-7 w-7 text-slate-300" /><h3 className="mt-3 text-base font-extrabold text-slate-900">No programmes found</h3><p className="mt-1 text-xs text-slate-500">Try another search term or category.</p><button type="button" onClick={() => { setSearch(''); setCategory('All Programmes'); }} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800">Clear filters</button></div>}
      </section>
    </main>
  );
}
