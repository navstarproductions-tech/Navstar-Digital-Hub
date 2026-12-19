import { ReactNode } from 'react';

export function NavstarPortalGate({ children }: { role: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-emerald-50 px-4 py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-70" style={{ backgroundImage: 'radial-gradient(circle at 12% 18%, rgba(212,175,55,.18), transparent 27%), radial-gradient(circle at 88% 82%, rgba(16,185,129,.12), transparent 30%)' }} />
      <section aria-label="Navstar sign in" className="relative w-full max-w-[360px] overflow-hidden rounded-2xl border border-amber-300/80 bg-white px-5 pb-6 pt-5 shadow-[0_22px_70px_rgba(15,43,84,.16)] sm:px-6">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-900 via-amber-400 to-emerald-500" />
        <div className="mb-5 flex justify-center">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-16 w-16 object-contain" />
        </div>
        <div className="w-full">{children}</div>
      </section>
    </main>
  );
}
