import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { INITIAL_COURSES } from '@/data/courses';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, GraduationCap, Sparkles } from 'lucide-react';
import type { Course } from '@/types';
import { CourseEnrollmentAction } from '@/components/CourseEnrollmentAction';
import { IntakeCountdown } from '@/components/IntakeCountdown';

function displayFee(price: number) {
  return Number(price) > 0
    ? `KSh ${Number(price).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
    : 'Fee to be confirmed';
}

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
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-slate-50 py-20 sm:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-blue-700"><Sparkles className="h-4 w-4" /> Learn · Create · Innovate</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Featured programmes</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Practical digital and technology training to help you develop useful skills and move confidently into the digital era.</p>
          </div>
          <Button asChild variant="outline" className="rounded-xl border-slate-300 font-bold">
            <Link to="/courses">Explore all courses <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>

        <div className="mb-8"><IntakeCountdown /></div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {courses.slice(0, 4).map(course => (
            <Card key={course.id} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl">
              <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-blue-100 to-cyan-100">
                {course.image ? <img src={course.image} alt={course.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" /> : <div className="flex h-full items-center justify-center text-blue-700"><GraduationCap className="h-12 w-12" /></div>}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent" />
                <div className="absolute left-4 top-4"><Badge variant="secondary" className="border-none bg-white/90 font-bold text-slate-900 backdrop-blur">{course.category}</Badge></div>
                <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-xs font-bold text-white"><Sparkles className="h-3.5 w-3.5 text-amber-300" />{course.level || 'Professional'}</span>
              </div>
              <CardHeader className="pb-2">
                <div className="mb-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-[.16em] text-blue-700"><GraduationCap className="h-3.5 w-3.5" /> Professional training</div>
                <CardTitle className="text-xl font-extrabold leading-snug text-slate-950">{course.title}</CardTitle>
                <CardDescription className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6">{course.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto pb-4">
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex items-center gap-1.5 text-slate-500"><Clock className="h-4 w-4 text-blue-700" /><span>{course.duration || 'Duration TBC'}</span></div>
                  <div className="text-right text-sm font-black text-slate-950">{displayFee(course.price)}</div>
                </div>
              </CardContent>
              <CardFooter className="pt-0">
                <CourseEnrollmentAction courseId={course.id} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100" />
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
