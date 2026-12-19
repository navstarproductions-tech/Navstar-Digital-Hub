import { ReactNode } from 'react';

export function NavstarPortalGate({ children, role }: { role: string; children: ReactNode }) {
  const portalTitle = role === 'admin' ? 'Administrator Portal' : role === 'student' ? 'Student Portal' : role === 'tutor' ? 'Tutor Portal' : role === 'finance' ? 'Finance Portal' : role === 'admissions' ? 'Admissions Portal' : role === 'principal' ? 'Principal Portal' : 'Secure Portal';

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#061936] px-4 py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'radial-gradient(ellipse at 16% 18%, rgba(212,175,55,.25), transparent 30%), radial-gradient(ellipse at 84% 78%, rgba(16,185,129,.22), transparent 32%), linear-gradient(135deg, #06152f 0%, #0b2c60 55%, #063b3a 100%)' }} />
      <section aria-label={portalTitle + ' sign in'} className="relative flex h-[440px] min-h-[440px] w-[440px] max-w-[calc(100vw-2rem)] shrink-0 flex-col items-center overflow-y-auto overflow-x-hidden rounded-[24px] border border-amber-300/70 bg-gradient-to-br from-[#12366f] via-[#0b2450] to-[#073c3a] px-6 pb-6 pt-5 shadow-[0_24px_70px_rgba(0,0,0,.48)]">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-400 via-amber-300 to-emerald-400" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full border border-amber-300/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full border border-emerald-300/10" />
        <div className="relative mb-2 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/50 bg-white/10 p-2 shadow-lg shadow-black/20">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub official logo" className="h-full w-full object-contain" />
        </div>
        <p className="relative text-center text-[11px] font-extrabold uppercase tracking-[.24em] text-amber-300">Navstar Digital Hub</p>
        <h1 className="relative mt-1 text-center text-2xl font-black tracking-tight text-white">{portalTitle}</h1>
        <p className="relative mt-1 text-center text-[10px] font-semibold uppercase tracking-[.2em] text-emerald-200">Institute · Home of Technocrats</p>
        <div aria-hidden="true" className="relative my-4 h-px w-full bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
        <div className="relative w-full">{children}</div>
      </section>
    </main>
  );
}
