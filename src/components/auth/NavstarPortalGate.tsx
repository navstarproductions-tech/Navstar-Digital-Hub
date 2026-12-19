import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, Users, BookOpen, Wallet, ClipboardList, ShieldCheck, BarChart3, FileText, GraduationCap } from 'lucide-react';

const GATES: Record<string, {title:string; headline:string; description:string; tagline:string; image:string; background:string; features:string[]; side:'left'|'right'; icon:any}> = {
  admin: { title:'Admin Portal', headline:'Your Command Center', description:'Complete institutional control — manage people, academics, finance and operations from one secure place.', tagline:'CONTROL · OVERSIGHT · EXCELLENCE', image:'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&q=80', background:'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1600&q=80', features:['Users & Roles','Academics','Finance','Analytics','System Settings'], side:'left', icon:LockKeyhole },
  student: { title:'Student Portal', headline:'Your Learning Journey Starts Here', description:'Access your courses, assignments, exams, results and academic resources — all in one place.', tagline:'LEARN · GROW · SUCCEED', image:'https://media.base44.com/images/public/693621b68f6c4ba305ab4330/d1df7681a_generated_image.png', background:'https://media.base44.com/images/public/693621b68f6c4ba305ab4330/31fb2eb70_generated_image.png', features:['My Courses','Assignments','Examinations','Results','Learning Resources'], side:'right', icon:GraduationCap },
  tutor: { title:'Tutor Portal', headline:'Teach. Inspire. Transform.', description:'Manage your classes, share resources, assess learners and track academic progress.', tagline:'EDUCATE · EMPOWER · EXCEL', image:'https://images.unsplash.com/photo-1509062522246-375597692c8b?w=1200&q=80', background:'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80', features:['My Classes','Assignments','Assessments','Student Progress','Resources'], side:'left', icon:BookOpen },
  finance: { title:'Finance Portal', headline:'Financial Control Made Simple', description:'Billing, payments, receipts and reports on one trustworthy finance platform.', tagline:'TRANSPARENT · ACCURATE · RELIABLE', image:'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=80', background:'https://images.unsplash.com/photo-1516321165247-4aa89a48be28?w=1600&q=80', features:['Student Billing','Payments','Receipts','Reports','Banking'], side:'left', icon:Wallet },
  principal: { title:'Principal Portal', headline:'Lead With Confidence', description:'Institutional oversight, academic reports, approvals and governance.', tagline:'VISION · LEADERSHIP · EXCELLENCE', image:'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1200&q=80', background:'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80', features:['Academic Reports','Staff Oversight','Approvals','Governance','Administration'], side:'left', icon:BarChart3 },
  admissions: { title:'Admissions Portal', headline:'Every Admission, Carefully Managed', description:'Review applications, verify student records and manage admission processes securely.', tagline:'VERIFY · ADMIT · SUPPORT', image:'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200&q=80', background:'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80', features:['Applications','Student Records','Admission Decisions','Letters & Documents','Student Support'], side:'left', icon:FileText },
};

export function NavstarPortalGate({ role, children }: { role:string; children:ReactNode }) {
  const gate=GATES[role]||GATES.student;
  const reversed=gate.side==='right';
  const Icon=gate.icon;
  return <main className="relative isolate flex min-h-screen overflow-hidden bg-[#041228] text-white">
    <img src={gate.background} alt="" aria-hidden="true" className="fixed inset-0 -z-20 h-full w-full object-cover"/>
    <div className="fixed inset-0 -z-10 bg-gradient-to-b from-[#041228]/80 via-[#041228]/55 to-[#041228]/90"/>
    <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_20%,rgba(0,71,171,.42),transparent_48%),radial-gradient(ellipse_at_85%_80%,rgba(16,185,129,.22),transparent_42%)]"/>
    <Link to="/" className="absolute right-5 top-5 z-30 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"><ArrowLeft className="h-4 w-4"/>Back to Home</Link>
    <div className={`relative z-10 hidden w-[58%] flex-col justify-between p-10 xl:p-14 lg:flex ${reversed?'order-2':'order-1'}`}>
      <div className="flex items-center gap-4">
        <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-24 w-24 rounded-2xl bg-white p-1.5 object-contain shadow-xl"/>
        <div><h2 className="text-2xl font-black tracking-tight xl:text-3xl">NAVSTAR DIGITAL HUB</h2><div className="mt-2 flex items-center gap-3"><span className="h-px w-10 bg-[#D4AF37]"/><span className="text-xs font-bold tracking-[.2em] text-[#D4AF37]">HOME OF TECHNOCRATS</span><span className="h-px w-10 bg-[#D4AF37]"/></div></div>
      </div>
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[.22em]"><Icon className="h-4 w-4 text-[#D4AF37]"/>{gate.title}</div>
        <h1 className="mt-5 text-4xl font-black leading-tight xl:text-5xl">{gate.headline}</h1>
        <div className="mt-4 h-1 w-28 rounded-full bg-gradient-to-r from-[#D4AF37] to-transparent"/>
        <p className="mt-4 max-w-xl text-sm leading-7 text-white/80">{gate.description}</p>
        <img src={gate.image} alt="" className="mt-8 h-56 w-full max-w-xl rounded-2xl border border-white/20 object-cover shadow-2xl xl:h-64"/>
      </div>
      <div><div className="flex flex-wrap gap-x-7 gap-y-4">{gate.features.map((feature,i)=><div key={feature} className="flex items-center gap-2 text-xs font-semibold text-white/85"><span className="text-[#D4AF37]">{['✦','◆','●','✧','◇'][i]}</span>{feature}</div>)}</div><p className="mt-5 text-sm font-semibold tracking-[.18em] text-[#D4AF37]">{gate.tagline}</p></div>
    </div>
    <div className={`relative z-10 flex w-full items-center justify-center px-4 py-16 sm:px-8 lg:w-[42%] ${reversed?'order-1':'order-2'}`}>
      <div className="w-full max-w-md">
        <div className="mb-5 text-center lg:hidden"><img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="mx-auto mb-3 h-20 w-24 rounded-xl bg-white p-1 object-contain"/><h1 className="text-xl font-black">NAVSTAR DIGITAL HUB</h1><p className="mt-1 text-[10px] font-bold tracking-[.2em] text-[#D4AF37]">HOME OF TECHNOCRATS</p><p className="mt-3 text-sm font-semibold">{gate.title}</p></div>
        <div className="relative rounded-[2rem] p-[2px] shadow-[0_25px_70px_rgba(0,0,0,.7)] before:absolute before:-inset-1 before:-z-10 before:rounded-[2rem] before:bg-[conic-gradient(from_0deg,#D4AF37,#0047AB,#D4AF37,#8a3a00,#D4AF37)] before:opacity-70 before:blur-xl">
          <div className={`relative rounded-[1.9rem] border border-white/15 bg-gradient-to-b from-[#0a3d91]/95 via-[#072b6b]/95 to-[#041c4d]/95 p-5 shadow-2xl backdrop-blur-xl sm:p-7 ${role==='admin'?'mx-auto h-[260px] w-[260px] overflow-y-auto p-2 sm:p-2':''}`}>
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3"><div className="flex min-w-0 items-center gap-2"><img src="/Navstar_Official_Logo.jpg" alt="" className="h-10 w-10 rounded-lg bg-white p-1 object-contain"/><div className="min-w-0"><p className="truncate text-xs font-extrabold">NAVSTAR DIGITAL HUB</p><p className="text-[8px] font-bold tracking-[.16em] text-[#F5D67B]">HOME OF TECHNOCRATS</p></div></div><span className="shrink-0 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2 py-1 text-[9px] font-bold text-[#F5D67B]">{gate.title}</span></div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white/85"><ShieldCheck className="h-4 w-4 shrink-0 text-[#F5D67B]"/>Secure {gate.title} Access</div>
            <div className="mb-4 rounded-xl border border-white/15 bg-white/10 p-3 text-[11px] leading-relaxed text-white/80">{role==='student'?'Sign in with your Student ID or registered email and password.':role==='admin'?'Enter your Admin Staff ID to load your registered profile, verify your identity, then login.':`Enter your ${roleLabelSafe(role)} Staff ID to load your registered profile, then verify to enter.`}</div>
            {children}
            <div className="mt-4 border-t border-white/10 pt-3 text-center text-[9px] font-bold tracking-[.18em] text-[#F5D67B]">HOME OF TECHNOCRATS</div>
          </div>
        </div>
        <p className="mt-5 text-center text-[10px] text-white/55">Protected by Navstar Digital Hub Security</p>
      </div>
    </div>
  </main>;
}
function roleLabelSafe(role:string){return role.charAt(0).toUpperCase()+role.slice(1);}
