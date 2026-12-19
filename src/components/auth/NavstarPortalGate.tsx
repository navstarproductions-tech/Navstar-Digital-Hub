import { ReactNode } from 'react';
import { BookOpen, ClipboardList, GraduationCap, ShieldCheck, WalletCards, Crown, Sparkles } from 'lucide-react';

const portalDesigns: Record<string, { title: string; icon: typeof ShieldCheck; card: string; accent: string; glow: string; motif: string }> = {
  admin: { title: 'Administrator Portal', icon: ShieldCheck, card: 'from-[#142e68] via-[#10244f] to-[#123f49]', accent: 'text-amber-300', glow: 'border-amber-300/35', motif: 'ring-amber-300/20' },
  student: { title: 'Student Portal', icon: GraduationCap, card: 'from-[#123b70] via-[#102b59] to-[#07534f]', accent: 'text-cyan-200', glow: 'border-cyan-300/35', motif: 'ring-cyan-300/20' },
  tutor: { title: 'Tutor Portal', icon: BookOpen, card: 'from-[#26316b] via-[#182b59] to-[#164a55]', accent: 'text-violet-200', glow: 'border-violet-300/35', motif: 'ring-violet-300/20' },
  finance: { title: 'Finance Portal', icon: WalletCards, card: 'from-[#123e52] via-[#10364c] to-[#164b43]', accent: 'text-emerald-200', glow: 'border-emerald-300/35', motif: 'ring-emerald-300/20' },
  admissions: { title: 'Admissions Portal', icon: ClipboardList, card: 'from-[#3a2d64] via-[#1e2c59] to-[#12444e]', accent: 'text-fuchsia-200', glow: 'border-fuchsia-300/35', motif: 'ring-fuchsia-300/20' },
  principal: { title: 'Principal Portal', icon: Crown, card: 'from-[#45335b] via-[#1b2e59] to-[#0c4549]', accent: 'text-rose-200', glow: 'border-rose-300/35', motif: 'ring-rose-300/20' },
};

export function NavstarPortalGate({ children, role }: { role: string; children: ReactNode }) {
  const design = portalDesigns[role] ?? { title: 'Secure Portal', icon: Sparkles, card: 'from-[#12366f] via-[#0b2450] to-[#073c3a]', accent: 'text-amber-300', glow: 'border-amber-300/35', motif: 'ring-amber-300/20' };
  const PortalIcon = design.icon;

  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-[#06152f] px-4 py-7">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0" style={{ backgroundImage: 'radial-gradient(ellipse at 12% 16%, rgba(212,175,55,.18), transparent 29%), radial-gradient(ellipse at 88% 82%, rgba(16,185,129,.17), transparent 31%), linear-gradient(135deg, #06152f 0%, #0b2c60 55%, #063b3a 100%)' }} />
      <div className="relative flex w-full max-w-[440px] flex-col items-center">
        <section aria-label={design.title + ' sign in'} className={`relative flex min-h-[440px] w-full flex-col items-center overflow-y-auto overflow-x-hidden rounded-[26px] border border-white/15 bg-gradient-to-br ${design.card} px-6 pb-6 pt-5 shadow-[0_26px_80px_rgba(0,0,0,.5)] ring-1 ${design.motif}`}>
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-400 via-amber-300 to-emerald-400" />
          <div aria-hidden="true" className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-2 ${design.glow} ring-8 ${design.motif}`} />
          <div aria-hidden="true" className={`pointer-events-none absolute -bottom-14 -left-12 h-40 w-40 rotate-45 rounded-[30px] border ${design.glow}`} />
          <div className={`relative mb-2 flex h-[68px] w-[68px] items-center justify-center rounded-[21px] border ${design.glow} bg-white/10 p-2 shadow-xl shadow-black/25 backdrop-blur-sm`}>
            <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub official logo" className="h-full w-full object-contain" />
            <span className={`absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-[#092448] ${design.accent}`}><PortalIcon className="h-4 w-4" /></span>
          </div>
          <p className="relative text-center text-[11px] font-extrabold uppercase tracking-[.24em] text-amber-300">Navstar Digital Hub</p>
          <p className="relative mt-2 text-center text-xs font-semibold tracking-[.18em] text-white/75">WELCOME TO</p>
          <h1 className="relative mt-0.5 text-center text-[25px] font-black leading-tight tracking-tight text-white">{design.title}</h1>
          <p className={`relative mt-1 text-center text-[10px] font-bold uppercase tracking-[.2em] ${design.accent}`}>Institute · Home of Technocrats</p>
          <div aria-hidden="true" className="relative my-4 h-px w-full bg-gradient-to-r from-transparent via-amber-300/55 to-transparent" />
          <div className="relative w-full">{children}</div>
        </section>
        <footer className="relative mt-4 px-2 text-center text-[11px] leading-5 text-blue-100/65">
          <p>© {new Date().getFullYear()} Navstar Digital Hub. All rights reserved.</p>
          <p>Designed by <span className="font-bold tracking-wide text-amber-300">Navstar Systems</span></p>
        </footer>
      </div>
    </main>
  );
}
