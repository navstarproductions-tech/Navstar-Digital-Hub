import { ReactNode } from 'react';

export function NavstarPortalGate({ children }: { role: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#071b3d] px-3 py-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'radial-gradient(ellipse at 15% 20%, rgba(212,175,55,.24), transparent 32%), radial-gradient(ellipse at 85% 78%, rgba(16,185,129,.20), transparent 34%), linear-gradient(135deg, #06152f 0%, #0b2c60 52%, #063b3a 100%)' }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.12]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
      <section aria-label="Navstar sign in" className="relative w-full max-w-[280px] overflow-hidden rounded-[18px] border border-amber-400/70 bg-gradient-to-br from-[#102f65] via-[#0b2450] to-[#073c3a] px-4 pb-4 pt-4 shadow-[0_18px_48px_rgba(0,0,0,.42)]">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-400 via-amber-400 to-emerald-400" />
        <div className="mb-3 flex justify-center">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-12 w-12 object-contain" />
        </div>
        <div className="w-full">{children}</div>
      </section>
    </main>
  );
}
