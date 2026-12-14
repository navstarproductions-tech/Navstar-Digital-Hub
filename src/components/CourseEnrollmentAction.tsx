import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, PhoneCall, X } from 'lucide-react';
import { INITIAL_COURSES } from '@/data/courses';

type Intake = {
  name?: string;
  enrollmentOpen?: string;
  enrollmentClose?: string;
  trainingStart?: string;
  notice?: string;
  status?: 'open' | 'upcoming' | 'closed' | 'not-configured';
} | null;

function formatDate(value?: string) {
  if (!value) return 'To be announced';
  const date = new Date(value + 'T12:00:00+03:00');
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi', day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
}

function Countdown({ milliseconds }: { milliseconds: number }) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const units = [
    { label: 'Days', value: Math.floor(total / 86400) },
    { label: 'Hours', value: Math.floor((total % 86400) / 3600) },
    { label: 'Minutes', value: Math.floor((total % 3600) / 60) },
    { label: 'Seconds', value: total % 60 },
  ];
  return <div className="grid grid-cols-4 gap-2">
    {units.map(unit => <div key={unit.label} className="rounded-xl border border-cyan-200/15 bg-slate-950/40 px-1.5 py-3 text-center">
      <div className="font-mono text-xl font-black tabular-nums text-white sm:text-2xl">{String(unit.value).padStart(2, '0')}</div>
      <div className="mt-1 text-[9px] font-bold uppercase tracking-wider text-cyan-200">{unit.label}</div>
    </div>)}
  </div>;
}

export function CourseEnrollmentAction({ courseId, className }: { courseId: string; className?: string }) {
  const navigate = useNavigate();
  const [intake, setIntake] = useState<Intake>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    fetch('/api/intake', { cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() as Promise<{ intake?: Intake }> : null)
      .then((data) => { if (active) setIntake(data?.intake || null); })
      .catch(() => { if (active) setIntake(null); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearInterval(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const opensAt = intake?.enrollmentOpen ? new Date(intake.enrollmentOpen + 'T00:00:00+03:00').getTime() : 0;
  const closesAt = intake?.enrollmentClose ? new Date(intake.enrollmentClose + 'T23:59:59+03:00').getTime() : 0;
  const phase = useMemo(() => {
    if (!loaded) return 'loading';
    if (!opensAt || !closesAt) return 'unpublished';
    if (now < opensAt) return 'upcoming';
    if (now <= closesAt) return 'open';
    return 'ended';
  }, [loaded, opensAt, closesAt, now]);
  const course = INITIAL_COURSES.find(item => String(item.id) === String(courseId));
  const buttonClass = className || 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-200';

  const handleEnroll = () => {
    setNow(Date.now());
    if (phase === 'open') navigate('/enroll/' + courseId);
    else setOpen(true);
  };

  const closePopup = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={handleEnroll} className={buttonClass}>
        Enroll <ArrowRight className="h-4 w-4" />
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closePopup(); }}
        >
          <section
            className="relative my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#102e62] via-[#0b2147] to-[#07172f] text-white shadow-2xl shadow-slate-950/50"
            role="dialog"
            aria-modal="true"
            aria-labelledby="navstar-enrollment-title"
          >
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
            <div className="relative flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.22em] text-amber-300">Navstar Digital Hub · Home of Technocrats</p>
                <h2 id="navstar-enrollment-title" className="mt-1 text-xl font-black sm:text-2xl">
                  {phase === 'loading' ? 'Checking enrolment' : phase === 'open' ? 'Enrolment is open' : 'Enrolment is currently closed'}
                </h2>
              </div>
              <button type="button" onClick={closePopup} aria-label="Close enrolment information" className="shrink-0 rounded-full border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:bg-white/15">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative space-y-4 px-5 py-5 sm:px-6 sm:py-6">
              <div className="rounded-2xl border border-cyan-200/15 bg-white/[.06] p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-200">
                  <CheckCircle2 className="h-4 w-4" /> Selected programme
                </div>
                <p className="mt-2 text-lg font-extrabold">{course?.title || 'Course application'}</p>
                {course?.duration && <p className="mt-1 text-xs text-blue-200">Course duration: {course.duration}</p>}
                {course?.price !== undefined && <p className="mt-1 text-xs text-blue-200">Training fee: {Number(course.price) > 0 ? `KES ${Number(course.price).toLocaleString('en-KE')}` : 'To be confirmed'}</p>}
              </div>

              {!loaded ? <p className="text-sm text-blue-100">Please wait while we confirm the current intake dates.</p> : phase === 'upcoming' ? <>
                <div>
                  <p className="mb-3 text-sm font-semibold text-cyan-100">Applications open in</p>
                  <Countdown milliseconds={opensAt - now} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Opens</p><p className="mt-1 font-bold">{formatDate(intake?.enrollmentOpen)}</p></div>
                  <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Closes</p><p className="mt-1 font-bold">{formatDate(intake?.enrollmentClose)}</p></div>
                </div>
                {intake?.trainingStart && <p className="text-xs text-blue-200">Training is scheduled to start on <strong className="text-white">{formatDate(intake.trainingStart)}</strong>.</p>}
                {intake?.name && <p className="text-xs font-bold text-amber-200">{intake.name}</p>}
                {intake?.notice && <p className="text-xs leading-5 text-blue-100">{intake.notice}</p>}
                <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-cyan-200"><Clock3 className="h-3.5 w-3.5" /> Live countdown · East Africa Time</p>
              </> : phase === 'open' ? <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm text-emerald-100">Applications are currently being accepted. You can proceed to the course application.</div> : <>
                <div className="flex items-center gap-2 text-sm font-bold text-amber-200"><CalendarDays className="h-4 w-4" /> Next intake information</div>
                <p className="text-sm leading-6 text-blue-100">{intake?.notice || 'The current application window has ended. The next intake dates have not yet been published. Please contact Navstar for guidance.'}</p>
                {intake?.name && <p className="text-xs font-bold text-white">{intake.name}</p>}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Opens</p><p className="mt-1 font-bold">{formatDate(intake?.enrollmentOpen)}</p></div>
                  <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Closes</p><p className="mt-1 font-bold">{formatDate(intake?.enrollmentClose)}</p></div>
                </div>
                {intake?.trainingStart && <p className="text-xs text-blue-200">Training starts: {formatDate(intake.trainingStart)}</p>}
              </>}
            </div>

            <div className="relative flex flex-col gap-2 border-t border-white/10 bg-slate-950/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <button type="button" onClick={closePopup} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                <ArrowLeft className="h-4 w-4" /> Back to courses
              </button>
              <div className="flex flex-col gap-2 sm:flex-row">
                {phase === 'open' && <button type="button" onClick={() => { closePopup(); navigate('/enroll/' + courseId); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-300 focus:outline-none focus:ring-4 focus:ring-emerald-200/30">
                  Continue to application <ArrowRight className="h-4 w-4" />
                </button>}
                <a href="tel:+254797688576" className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300">
                  <PhoneCall className="h-4 w-4" /> Contact Navstar
                </a>
              </div>
            </div>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
