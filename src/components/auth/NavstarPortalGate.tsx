import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck, GraduationCap, BookOpen, Wallet, FileText, LockKeyhole, Sparkles } from 'lucide-react';

type Gate = { title:string; eyebrow:string; headline:string; description:string; tagline:string; features:string[]; icon:any; accent:string };
const GATES:Record<string,Gate>={
  admin:{title:'Administrator',eyebrow:'CONTROL CENTRE',headline:'Lead every part of Navstar.',description:'A single secure workspace for institutional operations, academic management, people, finance and system oversight.',tagline:'CLARITY. CONTROL. PROGRESS.',features:['People & permissions','Academic operations','Finance oversight','Reports & insights'],icon:LockKeyhole,accent:'from-amber-300 to-yellow-600'},
  student:{title:'Student',eyebrow:'LEARNING SPACE',headline:'Your next chapter starts here.',description:'Your learning, assessments, academic records and student services — connected in one place.',tagline:'LEARN. BUILD. ACHIEVE.',features:['Courses & resources','Assignments & exams','Results & records','Student services'],icon:GraduationCap,accent:'from-emerald-300 to-teal-500'},
  tutor:{title:'Tutor',eyebrow:'TEACHING WORKSPACE',headline:'Make every lesson count.',description:'A focused workspace to organise classes, support learners, assess progress and share resources.',tagline:'TEACH. INSPIRE. EMPOWER.',features:['Classes & learners','Learning resources','Assessments','Progress tracking'],icon:BookOpen,accent:'from-sky-300 to-blue-500'},
  finance:{title:'Finance',eyebrow:'FINANCE WORKSPACE',headline:'Keep every figure accountable.',description:'Manage billing, payments, receipts and financial reporting with clear operational oversight.',tagline:'ACCURACY. TRUST. ACCOUNTABILITY.',features:['Student billing','Payments & receipts','Financial reports','Reconciliation'],icon:Wallet,accent:'from-amber-300 to-orange-500'},
  admissions:{title:'Admissions',eyebrow:'ADMISSIONS WORKSPACE',headline:'Turn applications into opportunities.',description:'Review applications, validate records and coordinate admission decisions with confidence.',tagline:'WELCOME. VERIFY. ENROL.',features:['Applications','Applicant records','Admission decisions','Letters & documents'],icon:FileText,accent:'from-violet-300 to-fuchsia-500'},
  principal:{title:'Principal',eyebrow:'LEADERSHIP WORKSPACE',headline:'See the whole institution.',description:'Institutional oversight, academic reports, approvals and governance in one secure space.',tagline:'VISION. LEADERSHIP. EXCELLENCE.',features:['Academic reports','Staff oversight','Approvals','Governance'],icon:Sparkles,accent:'from-sky-300 to-indigo-500'}
};

export function NavstarPortalGate({role,children}:{role:string;children:ReactNode}){
  const gate=GATES[role]||GATES.student;
  const Icon=gate.icon;
  return <main className="relative isolate min-h-screen overflow-hidden bg-[#071321] text-white">
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_12%_15%,rgba(13,90,125,.42),transparent_38%),radial-gradient(ellipse_at_88%_82%,rgba(13,111,77,.28),transparent_35%),linear-gradient(135deg,#071321_0%,#0a1c32_48%,#06111e_100%)]"/>
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 opacity-[.12] [background-image:linear-gradient(rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px)] [background-size:54px_54px]"/>
    <div aria-hidden="true" className="pointer-events-none fixed -left-36 top-1/4 -z-10 h-96 w-96 rounded-full border border-emerald-200/10"/>
    <div aria-hidden="true" className="pointer-events-none fixed -right-28 bottom-[-8rem] -z-10 h-[34rem] w-[34rem] rounded-full border border-amber-200/10"/>
    <header className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 py-5 sm:px-9 lg:px-14">
      <Link to="/" className="group flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200/25 bg-emerald-300/10 text-emerald-200 shadow-lg shadow-emerald-950/30"><span className="text-lg font-black">N</span></div>
        <div><p className="text-sm font-black tracking-[.13em]">NAVSTAR <span className="text-emerald-300">DIGITAL HUB</span></p><p className="mt-0.5 text-[9px] font-bold tracking-[.25em] text-amber-300">HOME OF TECHNOCRATS</p></div>
      </Link>
      <Link to="/" className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-emerald-300/50 hover:bg-white/5 hover:text-white">Back to website <ArrowUpRight className="h-3.5 w-3.5"/></Link>
    </header>
    <div className="relative z-10 mx-auto grid min-h-[calc(100vh-84px)] w-full max-w-[1440px] items-center gap-10 px-5 pb-10 pt-4 sm:px-9 lg:grid-cols-[1.08fr_.92fr] lg:gap-16 lg:px-14 lg:pb-16">
      <section className="hidden max-w-2xl lg:block">
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-300/[.07] px-4 py-2 text-[10px] font-bold tracking-[.22em] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,.9)]"/>NAVSTAR SECURE PORTAL</div>
        <div className="relative mb-8 flex h-44 w-44 items-center justify-center rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/[.10] to-white/[.02] shadow-2xl shadow-black/30">
          <div className="absolute inset-3 rounded-[1.5rem] border border-amber-300/20"/>
          <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-300 to-teal-700 text-4xl font-black text-[#062019] shadow-xl shadow-emerald-950/60">N</div>
          <span className="absolute -right-3 top-8 rounded-full border border-amber-200/30 bg-[#18283a] px-3 py-1.5 text-[9px] font-bold tracking-widest text-amber-200">EST. 2024</span>
          <span className="absolute -bottom-3 left-7 rounded-full border border-emerald-200/20 bg-[#10283a] px-3 py-1.5 text-[9px] font-bold tracking-widest text-emerald-200">TECHNOLOGY · SYSTEMS</span>
        </div>
        <p className="text-xs font-bold tracking-[.28em] text-amber-300">{gate.eyebrow}</p>
        <h1 className="mt-4 max-w-xl text-5xl font-black leading-[1.08] tracking-tight xl:text-6xl">{gate.headline}</h1>
        <p className="mt-6 max-w-lg text-base leading-8 text-slate-300">{gate.description}</p>
        <div className="mt-9 grid max-w-xl grid-cols-2 gap-3">{gate.features.map((feature,i)=><div key={feature} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.035] px-4 py-3 text-xs font-semibold text-slate-200"><span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-300/10 text-[10px] font-black text-emerald-200">0{i+1}</span>{feature}</div>)}</div>
        <p className="mt-9 text-[10px] font-bold tracking-[.24em] text-amber-200/80">{gate.tagline}</p>
      </section>
      <section className="mx-auto w-full max-w-[470px]">
        <div className="mb-6 text-center lg:hidden"><p className="text-[10px] font-bold tracking-[.25em] text-amber-300">{gate.eyebrow}</p><h1 className="mt-2 text-3xl font-black tracking-tight">{gate.headline}</h1><p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-300">{gate.description}</p></div>
        <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0c1d30]/90 shadow-[0_28px_90px_rgba(0,0,0,.48)] backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-5 sm:px-8">
            <div className="flex items-center gap-3"><div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gate.accent} text-[#081725]`}><Icon className="h-5 w-5"/></div><div><p className="text-sm font-extrabold">{gate.title} sign in</p><p className="mt-0.5 text-[10px] text-slate-400">Authorised access only</p></div></div>
            <ShieldCheck className="h-5 w-5 text-emerald-300"/>
          </div>
          <div className="px-6 py-6 sm:px-8 sm:py-8">{children}</div>
          <div className="flex items-center justify-between border-t border-white/10 px-6 py-4 text-[9px] text-slate-500 sm:px-8"><span>© Navstar Digital Hub</span><span className="font-bold tracking-[.16em] text-emerald-300/70">SECURE ACCESS</span></div>
        </div>
        <p className="mt-5 text-center text-[10px] text-slate-500">Protected access · Home of Technocrats</p>
      </section>
    </div>
  </main>;
}
