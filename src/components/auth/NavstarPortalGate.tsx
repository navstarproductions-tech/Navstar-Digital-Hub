import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, GraduationCap, BookOpen, Wallet, FileText, LockKeyhole, Sparkles } from 'lucide-react';

type Gate = { title:string; eyebrow:string; headline:string; description:string; tagline:string; features:string[]; icon:any; accent:string };
const GATES:Record<string,Gate>={
  admin:{title:'Administrator',eyebrow:'CONTROL CENTRE',headline:'Administrator sign in',description:'Secure access to institutional operations, academic management, people, finance and system oversight.',tagline:'CLARITY · CONTROL · PROGRESS',features:['People & permissions','Academic operations','Finance oversight','Reports & insights'],icon:LockKeyhole,accent:'from-amber-300 to-yellow-600'},
  student:{title:'Student',eyebrow:'LEARNING SPACE',headline:'Welcome back, Student',description:'Access your learning, assessments, academic records and student services.',tagline:'LEARN · BUILD · ACHIEVE',features:['Courses & resources','Assignments & exams','Results & records','Student services'],icon:GraduationCap,accent:'from-emerald-300 to-teal-500'},
  tutor:{title:'Tutor',eyebrow:'TEACHING WORKSPACE',headline:'Tutor sign in',description:'Organise classes, support learners, assess progress and share resources.',tagline:'TEACH · INSPIRE · EMPOWER',features:['Classes & learners','Learning resources','Assessments','Progress tracking'],icon:BookOpen,accent:'from-sky-300 to-blue-500'},
  finance:{title:'Finance',eyebrow:'FINANCE WORKSPACE',headline:'Finance sign in',description:'Manage billing, payments, receipts and financial reporting securely.',tagline:'ACCURACY · TRUST · ACCOUNTABILITY',features:['Student billing','Payments & receipts','Financial reports','Reconciliation'],icon:Wallet,accent:'from-amber-300 to-orange-500'},
  admissions:{title:'Admissions',eyebrow:'ADMISSIONS WORKSPACE',headline:'Admissions sign in',description:'Review applications, validate records and coordinate admission decisions.',tagline:'WELCOME · VERIFY · ENROL',features:['Applications','Applicant records','Admission decisions','Letters & documents'],icon:FileText,accent:'from-violet-300 to-fuchsia-500'},
  principal:{title:'Principal',eyebrow:'LEADERSHIP WORKSPACE',headline:'Principal sign in',description:'Institutional oversight, academic reports, approvals and governance.',tagline:'VISION · LEADERSHIP · EXCELLENCE',features:['Academic reports','Staff oversight','Approvals','Governance'],icon:Sparkles,accent:'from-sky-300 to-indigo-500'}
};

export function NavstarPortalGate({role,children}:{role:string;children:ReactNode}){
  const gate=GATES[role]||GATES.student;
  const Icon=gate.icon;
  return <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#071321] text-white">
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,rgba(13,90,125,.42),transparent_42%),radial-gradient(ellipse_at_10%_90%,rgba(13,111,77,.25),transparent_35%),linear-gradient(145deg,#071321_0%,#0a1c32_52%,#06111e_100%)]"/>
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 opacity-[.10] [background-image:linear-gradient(rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px)] [background-size:54px_54px]"/>
    <Link to="/" className="absolute right-5 top-5 z-20 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[.04] px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-emerald-300/50 hover:bg-white/10 hover:text-white"><ArrowLeft className="h-3.5 w-3.5"/>Back to website</Link>
    <header className="relative z-10 flex w-full justify-center px-5 pb-3 pt-8 sm:pt-10">
      <Link to="/" className="flex flex-col items-center text-center">
        <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub logo" className="h-[76px] w-[76px] rounded-2xl border border-white/15 bg-white p-1.5 object-contain shadow-xl shadow-black/30"/>
        <p className="mt-3 text-base font-black tracking-[.15em] sm:text-lg">NAVSTAR <span className="text-emerald-300">DIGITAL HUB</span></p>
        <div className="mt-1.5 flex items-center gap-3"><span className="h-px w-7 bg-amber-300/70"/><p className="text-[9px] font-extrabold tracking-[.3em] text-amber-300">HOME OF TECHNOCRATS</p><span className="h-px w-7 bg-amber-300/70"/></div>
      </Link>
    </header>
    <div className="relative z-10 flex w-full flex-1 items-center justify-center px-4 pb-10 pt-5 sm:px-6 sm:pb-14">
      <section className="mx-auto w-full max-w-[460px]">
        <div className="mb-5 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-300/[.07] px-3.5 py-1.5 text-[9px] font-bold tracking-[.22em] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/>{gate.eyebrow}</div>
          <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{gate.headline}</h1>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-300 sm:text-sm">{gate.description}</p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-emerald-100/15 bg-[#0c1d30]/95 shadow-[0_28px_90px_rgba(0,0,0,.55)] backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3"><div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gate.accent} text-[#081725]`}><Icon className="h-5 w-5"/></div><div><p className="text-sm font-extrabold">{gate.title} Portal</p><p className="mt-0.5 text-[10px] text-slate-400">Secure authorised access</p></div></div>
            <ShieldCheck className="h-5 w-5 text-emerald-300"/>
          </div>
          <div className="px-5 py-6 sm:px-7 sm:py-7">{children}</div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-3.5 text-[9px] text-slate-500 sm:px-7"><span>© Navstar Digital Hub</span><span className="font-bold tracking-[.16em] text-amber-200/80">{gate.tagline}</span></div>
        </div>
        <p className="mt-4 text-center text-[10px] text-slate-500">Protected by Navstar Digital Hub Security</p>
      </section>
    </div>
  </main>;
}
