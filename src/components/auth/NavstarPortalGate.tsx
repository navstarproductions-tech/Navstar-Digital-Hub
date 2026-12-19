import { ReactNode } from 'react';

export function NavstarPortalGate({ children }: { role: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#061936] px-3 py-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'radial-gradient(ellipse at 18% 22%, rgba(212,175,55,.22), transparent 30%), radial-gradient(ellipse at 82% 76%, rgba(16,185,129,.18), transparent 32%), linear-gradient(135deg, #06152f 0%, #0b2c60 55%, #063b3a 100%)' }} />
      <section aria-label="Navstar sign in" className="relative flex h-[880px] min-h-[880px] w-[880px] max-w-[880px] shrink-0 flex-col justify-center overflow-y-auto overflow-x-hidden rounded-[10px] border border-amber-400/70 bg-gradient-to-br from-[#102f65] via-[#0b2450] to-[#073c3a] px-2 pb-2 pt-1.5 shadow-[0_14px_38px_rgba(0,0,0,.38)]">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-400 via-amber-400 to-emerald-400" />
        <div className="mb-1 flex justify-center">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-7 w-7 object-contain" />
        </div>
        <div className="w-full">{children}</div>
      </section>
    </main>
  );
}
