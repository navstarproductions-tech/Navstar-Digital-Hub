import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { INITIAL_COURSES } from '@/data/courses';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { Course } from '@/types';
import { CourseEnrollmentAction } from '@/components/CourseEnrollmentAction';
import { IntakeCountdown } from '@/components/IntakeCountdown';

export function FeaturedCourses() {
  const [courses, setCourses] = useState(INITIAL_COURSES);

  useEffect(() => {
    let active = true;
    fetch('/api/courses')
      .then(async response => response.ok ? response.json() as Promise<{ courses?: Course[] }> : null)
      .then(result => { if (active && result?.courses?.length) setCourses(result.courses); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-slate-50 py-8 sm:py-10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="max-w-2xl">
            
            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">Featured programmes</h2>
            
          </div>
          <Button asChild variant="outline" className="rounded-xl border-slate-300 font-bold">
            <Link to="/courses">Explore all courses <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>

        <div className="mb-4"><IntakeCountdown /></div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {courses.slice(0, 4).map(course => (
            <div key={course.id} className="group flex min-h-[155px] flex-col items-center rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpen className="h-5 w-5" /></div>
              <h3 className="mt-2 line-clamp-2 min-h-9 text-xs font-extrabold leading-4 text-slate-900">{course.title}</h3>
              <p className="mt-1 text-[10px] text-slate-500">{course.duration || 'Duration TBC'}</p>
              <div className="mt-auto w-full pt-2"><CourseEnrollmentAction courseId={course.id} className="inline-flex w-full items-center justify-center rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-800" /></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
