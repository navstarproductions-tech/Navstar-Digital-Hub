import { ReactNode } from 'react';
import { LockKeyhole, BookOpen, Wallet, FileText, GraduationCap, ShieldCheck } from 'lucide-react';

type GateContent = { title: string; icon: any };

const GATES: Record<string, GateContent> = {
  admin: { title: 'Admin Login', icon: LockKeyhole },
  student: { title: 'Student Login', icon: GraduationCap },
  tutor: { title: 'Tutor Login', icon: BookOpen },
  finance: { title: 'Finance Login', icon: Wallet },
  admissions: { title: 'Admissions Login', icon: FileText },
  principal: { title: 'Principal Login', icon: ShieldCheck },
};

export function NavstarPortalGate({ role, children }: { role: string; children: ReactNode }) {
  const gate = GATES[role] || GATES.student;
  const Icon = gate.icon;
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#650b13] via-[#a30f20] to-[#3b0710] px-4 py-8">
      <div className="pointer-events-none absolute inset-0 opacity-20" aria-hidden="true" style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, #ffb4b4 0, transparent 28%), radial-gradient(circle at 85% 80%, #ef4444 0, transparent 30%)' }} />
      <section aria-label={gate.title} className="relative z-10 w-full max-w-[420px] rounded-2xl border border-red-200/70 bg-white p-5 shadow-[0_28px_90px_rgba(25,0,0,.42)] sm:p-7">
        <header className="mb-6 text-center">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="mx-auto mb-3 h-14 w-14 object-contain" />
          <p className="text-[10px] font-extrabold tracking-[.2em] text-red-700">NAVSTAR DIGITAL HUB</p>
          <p className="mt-1 text-[9px] font-bold tracking-[.16em] text-slate-500">HOME OF TECHNOCRATS</p>
          <div className="mx-auto mt-5 flex h-11 w-11 items-center justify-center rounded-xl bg-red-700 text-white shadow-md shadow-red-900/20"><Icon className="h-5 w-5" /></div>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900">{gate.title}</h1>
        </header>
        {children}
      </section>
    </main>
  );
}
