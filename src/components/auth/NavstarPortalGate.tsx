import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, BookOpen, Wallet, FileText, GraduationCap, ShieldCheck, Sparkles, CheckCircle2 } from 'lucide-react';

type GateContent = {
  title: string; eyebrow: string; headline: string; emphasis: string;
  description: string; image: string; highlights: string[]; icon: any;
};

const GATES: Record<string, GateContent> = {
  admin: {
    title: 'Admin Portal', eyebrow: 'INSTITUTION CONTROL', headline: 'Lead with', emphasis: 'clarity.',
    description: 'Your central workspace for people, academics, finance and the day-to-day running of Navstar.',
    image: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=2000&q=90',
    highlights: ['System administration', 'User and role management', 'Analytics and reports', 'Institution settings'], icon: LockKeyhole
  },
  student: {
    title: 'Student Portal', eyebrow: 'YOUR LEARNING SPACE', headline: 'Make every day', emphasis: 'count.',
    description: 'Everything you need to stay on top of your learning, coursework, examinations and academic progress.',
    image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=2000&q=90',
    highlights: ['My courses and modules', 'Assignments and examinations', 'Results and progress', 'Learning resources'], icon: GraduationCap
  },
  tutor: {
    title: 'Tutor Portal', eyebrow: 'TEACHING WORKSPACE', headline: 'Inspire the', emphasis: 'next generation.',
    description: 'A focused workspace to manage classes, guide learners, assess performance and share resources.',
    image: 'https://images.unsplash.com/photo-1509062522246-375597692c8b?w=2000&q=90',
    highlights: ['Class and module management', 'Assignments and assessments', 'Student progress', 'Teaching resources'], icon: BookOpen
  },
  finance: {
    title: 'Finance Portal', eyebrow: 'FINANCIAL OPERATIONS', headline: 'Every figure,', emphasis: 'in focus.',
    description: 'Manage student accounts, payments, receipts and financial reporting with confidence.',
    image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=2000&q=90',
    highlights: ['Student billing and balances', 'Payments and receipts', 'Reconciliation', 'Financial reports'], icon: Wallet
  },
  admissions: {
    title: 'Admissions Portal', eyebrow: 'STUDENT INTAKE', headline: 'Open the door', emphasis: 'to opportunity.',
    description: 'Review applications, verify details and guide each applicant through the admission journey.',
    image: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=2000&q=90',
    highlights: ['Application review', 'Applicant verification', 'Admission decisions', 'Student records and letters'], icon: FileText
  },
  principal: {
    title: 'Principal Portal', eyebrow: 'INSTITUTIONAL LEADERSHIP', headline: 'See the whole', emphasis: 'picture.',
    description: 'Institutional oversight, approvals and academic performance in one leadership workspace.',
    image: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=2000&q=90',
    highlights: ['Institutional reports', 'Staff oversight', 'Approvals', 'Academic performance'], icon: ShieldCheck
  }
};

export function NavstarPortalGate({ role, children }: { role: string; children: ReactNode }) {
  const gate = GATES[role] || GATES.student;
  const Icon = gate.icon;
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061b43] text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[1.12fr_.88fr]">
        <section className="relative isolate flex min-h-[430px] flex-col justify-between overflow-hidden px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:px-14 lg:py-10">
          <img src={gate.image} alt="" aria-hidden="true" className="absolute inset-0 -z-30 h-full w-full object-cover"/>
          <div className="absolute inset-0 -z-20 bg-gradient-to-br from-[#041735]/90 via-[#06285c]/75 to-[#03122c]/90"/>
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_12%,rgba(0,100,255,.35),transparent_45%),linear-gradient(145deg,transparent_55%,rgba(0,160,92,.18))]"/>
          <Link to="/" className="group inline-flex w-fit items-center gap-3 rounded-2xl border border-white/20 bg-[#061b43]/35 px-3 py-2.5 backdrop-blur-md transition hover:bg-[#061b43]/60">
            <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-12 w-12 rounded-xl bg-white p-1 object-contain"/>
            <span><strong className="block text-sm font-black tracking-wide sm:text-base">NAVSTAR DIGITAL HUB</strong><span className="mt-1 block text-[10px] font-bold tracking-[.22em] text-[#f6d56e]">HOME OF TECHNOCRATS</span></span>
          </Link>
          <div className="max-w-2xl py-12 lg:py-0">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#f4cf56]/45 bg-[#071b3b]/45 px-4 py-2 text-[10px] font-extrabold tracking-[.2em] text-[#ffe28a] backdrop-blur"><Icon className="h-4 w-4"/>{gate.eyebrow}</div>
            <h1 className="max-w-xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">{gate.headline}<br/><span className="text-[#f6d15e]">{gate.emphasis}</span></h1>
            <p className="mt-6 max-w-lg text-sm leading-7 text-white/85 sm:text-base">{gate.description}</p>
            <div className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
              {gate.highlights.map(item => <div key={item} className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#061b43]/35 px-4 py-3 text-xs font-semibold text-white/95 backdrop-blur-sm"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400"/>{item}</div>)}
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-white/15 pt-5 text-[10px] font-semibold tracking-[.12em] text-white/65"><span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400"/> SECURE NAVSTAR ACCESS</span><span>LEARN · BUILD · EXCEL</span></div>
        </section>
        <section className="relative flex min-h-[620px] items-center justify-center overflow-hidden bg-[#f4f7fc] px-4 py-12 sm:px-8 lg:min-h-screen lg:px-10">
          <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-blue-200/45 blur-3xl"/>
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl"/>
          <div className="relative w-full max-w-[470px]">
            <div className="mb-7 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#073b91] text-white shadow-lg shadow-blue-900/20"><Icon className="h-7 w-7"/></div>
              <p className="text-[10px] font-extrabold tracking-[.24em] text-[#b38a18]">WELCOME BACK</p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-[#08265a]">{gate.title}</h2>
              <p className="mt-2 text-sm text-slate-500">Sign in to continue to your secure workspace.</p>
            </div>
            <div className="rounded-[28px] border border-[#d9e2f1] border-t-[5px] border-t-[#d7ad32] bg-white p-5 shadow-[0_24px_70px_rgba(7,32,75,.14)] sm:p-8">
              <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4"><div className="flex items-center gap-2.5"><img src="/Navstar_Official_Logo.jpg" alt="" className="h-9 w-9 rounded-lg object-contain"/><div><p className="text-xs font-extrabold text-[#08265a]">NAVSTAR DIGITAL HUB</p><p className="mt-0.5 text-[9px] font-bold tracking-[.16em] text-[#b38a18]">HOME OF TECHNOCRATS</p></div></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[9px] font-extrabold tracking-wide text-emerald-700">SECURE LOGIN</span></div>
              {children}
              <div className="mt-5 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[10px] font-semibold text-slate-400"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600"/> Your access is protected by Navstar security</div>
            </div>
            <p className="mt-5 text-center text-[10px] text-slate-400">© Navstar Digital Hub · Home of Technocrats</p>
            <Link to="/" className="mx-auto mt-3 flex w-fit items-center gap-2 text-xs font-semibold text-[#174a96] transition hover:text-[#b38a18]"><ArrowLeft className="h-3.5 w-3.5"/> Back to home</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
