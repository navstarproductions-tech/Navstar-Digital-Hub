import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Timer } from 'lucide-react';

export type IntakeCountdownData = {
  name?: string;
  enrollmentOpen?: string;
  enrollmentClose?: string;
  trainingStart?: string;
  notice?: string;
  status?: 'open' | 'upcoming' | 'closed' | 'not-configured';
};

function dateAt(value: string | undefined, endOfDay = false) {
  if (!value) return 0;
  return new Date(value + (endOfDay ? 'T23:59:59+03:00' : 'T00:00:00+03:00')).getTime();
}

function dateLabel(value?: string) {
  if (!value) return 'To be announced';
  return new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(value + 'T12:00:00+03:00'));
}

function unitsForCompact(milliseconds: number) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const units = [
    { label: 'Days', value: Math.floor(total / 86400) },
    { label: 'Hours', value: Math.floor((total % 86400) / 3600) },
    { label: 'Minutes', value: Math.floor((total % 3600) / 60) },
    { label: 'Seconds', value: total % 60 },
  ];
  return units;
}

export function IntakeCountdown({ intake: suppliedIntake }: { intake?: IntakeCountdownData | null } = {}) {
  const [fetchedIntake, setFetchedIntake] = useState<IntakeCountdownData | null>(null);
  const [loaded, setLoaded] = useState(Boolean(suppliedIntake));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (suppliedIntake !== undefined) {
      setFetchedIntake(suppliedIntake || null);
      setLoaded(true);
      return;
    }
    let active = true;
    fetch('/api/intake', { cache: 'no-store' })
      .then(response => response.ok ? response.json() as Promise<{ intake?: IntakeCountdownData | null }> : null)
      .then(data => { if (active) setFetchedIntake(data?.intake || null); })
      .catch(() => { if (active) setFetchedIntake(null); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [suppliedIntake]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const intake = suppliedIntake !== undefined ? suppliedIntake : fetchedIntake;
  const opensAt = dateAt(intake?.enrollmentOpen);
  const closesAt = dateAt(intake?.enrollmentClose, true);
  const phase = useMemo(() => {
    if (!loaded) return 'loading';
    if (!intake || !opensAt || !closesAt) return 'unpublished';
    if (now < opensAt) return 'upcoming';
    if (now <= closesAt) return 'open';
    return 'closed';
  }, [loaded, intake, opensAt, closesAt, now]);
  const target = phase === 'upcoming' ? opensAt : phase === 'open' ? closesAt : 0;

  return <section className="rounded-2xl border border-white/10 bg-slate-950/65 px-3 py-3 text-white shadow-inner sm:px-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-cyan-200"><CalendarClock className="h-3.5 w-3.5" /> Intake</div>
      {phase === 'open' ? <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-1 text-[9px] font-extrabold uppercase text-emerald-200">Open</span>
        : phase === 'upcoming' ? <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-1 text-[9px] font-extrabold uppercase text-cyan-200">Upcoming</span>
        : phase === 'closed' ? <span className="rounded-full border border-rose-300/20 bg-rose-300/10 px-2 py-1 text-[9px] font-extrabold uppercase text-rose-200">Closed</span> : null}
    </div>
    <h3 className="mt-1 text-sm font-extrabold text-white">{!loaded ? 'Loading intake…' : intake?.name || 'Next intake dates coming soon'}</h3>
    {(phase === 'upcoming' || phase === 'open') && <div className="mt-2 flex items-center gap-1.5">
      {unitsForCompact(target - now).map(unit => <div key={unit.label} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-1.5 py-1.5 text-center">
        <div className="font-mono text-base font-black tabular-nums text-white">{String(unit.value).padStart(2, '0')}</div>
        <div className="text-[8px] font-bold uppercase tracking-wide text-slate-400">{unit.label}</div>
      </div>)}
    </div>}
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
      <span><strong className="text-slate-200">Opens:</strong> {dateLabel(intake?.enrollmentOpen)}</span>
      <span><strong className="text-slate-200">Closes:</strong> {dateLabel(intake?.enrollmentClose)}</span>
      {intake?.trainingStart && <span><strong className="text-slate-200">Training:</strong> {dateLabel(intake.trainingStart)}</span>}
    </div>
    {phase === 'closed' && <p className="mt-1 text-[10px] text-slate-400">This enrolment window has ended. Watch for the next intake.</p>}
    {phase === 'unpublished' && <p className="mt-1 text-[10px] text-slate-400">Application dates will be published here.</p>}
    <div className="mt-2 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-cyan-200"><Timer className="h-3 w-3" /> Live EAT countdown</div>
  </section>;
}
