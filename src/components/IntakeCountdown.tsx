import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Clock3, Timer } from 'lucide-react';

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

function CountdownUnits({ milliseconds }: { milliseconds: number }) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const units = [
    { label: 'Days', value: Math.floor(total / 86400) },
    { label: 'Hours', value: Math.floor((total % 86400) / 3600) },
    { label: 'Minutes', value: Math.floor((total % 3600) / 60) },
    { label: 'Seconds', value: total % 60 },
  ];
  return <div className="grid grid-cols-4 gap-2 sm:gap-3">
    {units.map(unit => <div key={unit.label} className="rounded-xl border border-white/10 bg-slate-950/35 px-2 py-3 text-center">
      <div className="font-mono text-2xl font-black tabular-nums tracking-tight text-white sm:text-3xl">{String(unit.value).padStart(2, '0')}</div>
      <div className="mt-1 text-[9px] font-bold uppercase tracking-[.16em] text-blue-200 sm:text-[10px]">{unit.label}</div>
    </div>)}
  </div>;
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
    if (!loaded || !intake) return 'loading';
    if (!opensAt || !closesAt) return 'unpublished';
    if (now < opensAt) return 'upcoming';
    if (now <= closesAt) return 'open';
    return 'closed';
  }, [loaded, intake, opensAt, closesAt, now]);
  const target = phase === 'upcoming' ? opensAt : phase === 'open' ? closesAt : 0;

  return <section className="relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#0c2854] via-[#102e62] to-[#07172f] p-5 text-white shadow-xl sm:p-6">
    <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-amber-300"><CalendarClock className="h-4 w-4" /> Intake countdown</div>
        {phase === 'open' ? <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-200">Applications open</span>
          : phase === 'upcoming' ? <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-cyan-100">Opening soon</span>
          : phase === 'closed' ? <span className="rounded-full border border-rose-300/30 bg-rose-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-rose-200">Applications closed</span>
          : null}
      </div>
      <h3 className="mt-3 text-xl font-black sm:text-2xl">{!loaded ? 'Loading intake dates…' : intake?.name || 'Next intake dates coming soon'}</h3>
      {phase === 'upcoming' && <p className="mt-1 text-sm font-semibold text-cyan-100">Enrolment opens in</p>}
      {phase === 'open' && <p className="mt-1 text-sm font-semibold text-emerald-100">Enrolment is open · Closes in</p>}
      {phase === 'closed' && <p className="mt-1 text-sm text-blue-100">This enrolment window has ended. Watch this space for the next intake announcement.</p>}
      {phase === 'unpublished' && <p className="mt-1 text-sm text-blue-100">The next application dates will be published here by Navstar.</p>}
      {(phase === 'upcoming' || phase === 'open') && <div className="mt-4"><CountdownUnits milliseconds={target - now} /></div>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-blue-100">
        <span><strong className="text-white">Opens:</strong> {dateLabel(intake?.enrollmentOpen)}</span>
        <span><strong className="text-white">Closes:</strong> {dateLabel(intake?.enrollmentClose)}</span>
        {intake?.trainingStart && <span><strong className="text-white">Training starts:</strong> {dateLabel(intake.trainingStart)}</span>}
      </div>
      {intake?.notice && phase === 'closed' && <p className="mt-3 text-xs leading-5 text-blue-200">{intake.notice}</p>}
      <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-cyan-200"><Timer className="h-3.5 w-3.5" /> Live timer · East Africa Time (EAT)</div>
    </div>
  </section>;
}
