import { ReactNode } from 'react';

export function NavstarPortalGate({ children }: { role: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center bg-[#760b16] px-4 py-6">
      <section aria-label="Navstar sign in" className="w-full max-w-[360px] rounded-2xl border border-red-200 bg-white px-5 py-6 shadow-2xl sm:px-6">
        <div className="mb-5 flex justify-center">
          <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-16 w-16 object-contain" />
        </div>
        <div className="w-full">{children}</div>
      </section>
    </main>
  );
}
