import { Hero } from '@/components/home/Hero';
import { FeaturedCourses } from '@/components/home/FeaturedCourses';
import { Gallery } from '@/components/home/Gallery';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, BriefcaseBusiness, CalendarDays, ChevronDown, Code2, Cpu, ExternalLink, GraduationCap, Images, Lightbulb, Mail, MapPin, MonitorCog, Palette, Phone, Printer, ShieldCheck, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';

type PublicPost = { slug: string; title: string; summary?: string | null };

const faqs = [
  { q: 'What services does Navstar Digital Hub offer?', a: 'Computer training, printing and document services, online application assistance, graphic design, research support, website development and other digital services. Explore Services for the current catalogue.' },
  { q: 'Can I enroll for computer training?', a: 'Yes. Visit the Courses page to view available courses and follow the enrollment steps shown there.' },
  { q: 'Do you support students with online applications?', a: 'Yes. We provide guided assistance for services such as HELB and KUCCPS applications, subject to the relevant requirements and deadlines.' },
  { q: 'Can I book a service or ask for a quotation?', a: 'Yes. Contact the team by phone or WhatsApp with the service you need. We will guide you on requirements, availability and applicable charges.' },
  { q: 'Where is Navstar Digital Hub located?', a: 'Find Navstar Digital on Google Maps in Nambale, Busia. Our physical premises are temporary, so please confirm the current visiting location through our official listing or contact our team before travelling.' },
];

function HomeFaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  return <section className="bg-[#f5f8fc] py-14 sm:py-16"><div className="container mx-auto max-w-4xl px-4 sm:px-6">
    <div className="mb-9 text-center"><p className="text-xs font-extrabold uppercase tracking-[.28em] text-blue-700">Need to know?</p><h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">Frequently asked questions</h2><p className="mt-3 text-sm text-slate-600">Quick answers about training, services and how to get started.</p></div>
    <div className="space-y-3">{faqs.map((faq,i)=><article key={faq.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><button type="button" aria-expanded={open===i} onClick={()=>setOpen(open===i?null:i)} className="flex w-full items-center justify-between gap-4 p-5 text-left"><span className="font-bold text-slate-900">{faq.q}</span><ChevronDown className={`h-5 w-5 shrink-0 text-blue-700 transition-transform ${open===i?'rotate-180':''}`}/></button>{open===i&&<div className="border-t border-slate-100 px-5 pb-5 pt-4 text-sm leading-7 text-slate-600">{faq.a}</div>}</article>)}</div>
  </div></section>;
}

function FounderSection() {
 return <section className="bg-white py-16"><div className="container mx-auto grid items-center gap-10 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:px-8">
  <div className="relative mx-auto w-full max-w-md"><div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-blue-200 to-amber-100 blur-xl"/><div className="relative rounded-[1.7rem] border border-blue-100 bg-white p-8 shadow-xl"><div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-950 text-amber-300"><Lightbulb className="h-10 w-10"/></div><p className="mt-6 text-xs font-black uppercase tracking-[.25em] text-blue-700">Founder &amp; CEO</p><h3 className="mt-2 text-2xl font-black text-slate-950">Haron Simiyu</h3><p className="mt-1 text-sm font-semibold text-slate-500">Navstar Digital Hub</p><div className="mt-6 h-1 w-16 rounded-full bg-gradient-to-r from-blue-700 via-cyan-500 to-amber-400"/><p className="mt-5 text-sm leading-7 text-slate-600">Building practical access to technology, digital skills and useful solutions.</p></div></div>
  <div><p className="text-xs font-extrabold uppercase tracking-[.28em] text-blue-700">The story behind Navstar</p><h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">A vision to make technology practical and accessible.</h2><p className="mt-5 text-base leading-8 text-slate-600">Navstar Digital Hub was established in September 2024 with a simple ambition: bring digital skills, dependable support and technology solutions closer to people and organisations. NAVSTAR represents Nextgeneration Applications and Virtual Solution for Systems, Technology, Automation and Research.</p>
   <div className="mt-8 grid gap-4 sm:grid-cols-2"><article className="rounded-2xl border border-blue-100 bg-white p-5"><p className="text-xs font-black uppercase tracking-widest text-blue-700">Our mission</p><p className="mt-2 text-sm leading-7 text-slate-600">To empower people through practical digital education, accessible services and technology-driven solutions.</p></article><article className="rounded-2xl border border-amber-100 bg-white p-5"><p className="text-xs font-black uppercase tracking-widest text-amber-700">Our vision</p><p className="mt-2 text-sm leading-7 text-slate-600">A connected community where people can confidently learn, create and benefit from technology.</p></article></div>
   <div className="mt-8 flex flex-wrap gap-3"><Button asChild className="rounded-full bg-blue-700 px-6 hover:bg-blue-800"><Link to="/about">Read about Navstar <ArrowRight className="ml-2 h-4 w-4"/></Link></Button><Button asChild variant="outline" className="rounded-full"><Link to="/services">Explore services</Link></Button></div>
  </div>
 </div></section>;
}

function QuickServices() {
 const items=[{icon:Printer,title:'Printing & photocopying',text:'Document printing, scanning and finishing.'},{icon:GraduationCap,title:'Academic support',text:'Student applications and document assistance.'},{icon:ShieldCheck,title:'Online applications',text:'Guided KRA, HELB, KUCCPS and eCitizen support.'},{icon:Palette,title:'Graphic design',text:'Posters, branding and creative materials.'},{icon:Code2,title:'Web & programming',text:'Websites, coding and digital development.'},{icon:MonitorCog,title:'Computer training',text:'Practical ICT skills from foundational to advanced.'}];
 return <section className="bg-white py-14 sm:py-16"><div className="container mx-auto px-4 sm:px-6 lg:px-8"><div className="mb-9 text-center"><p className="text-xs font-extrabold uppercase tracking-[.25em] text-emerald-700">Everyday digital support</p><h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">Quick services</h2><p className="mt-3 text-sm text-slate-600">A snapshot of the support available through Navstar.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(({icon:Icon,title,text})=><article key={title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="h-5 w-5"/></span><div><h3 className="font-bold text-slate-950">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{text}</p></div></article>)}</div><div className="mt-8 text-center"><Link to="/services" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700">See all services <ArrowRight className="h-4 w-4"/></Link></div></div></section>;
}

function CampusLife() {
 return <section className="overflow-hidden bg-[#071329] py-20 text-white"><div className="container mx-auto grid items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8"><div><p className="text-xs font-extrabold uppercase tracking-[.28em] text-amber-300">Learning in action</p><h2 className="mt-4 text-3xl font-black sm:text-4xl">Build confidence by doing.</h2><p className="mt-5 text-base leading-8 text-slate-300">Digital skills become valuable when you can put them into practice. Our training approach focuses on guided learning, useful projects and the confidence to apply technology in everyday work.</p><div className="mt-8 grid gap-3 sm:grid-cols-2">{['Hands-on computer practice','Guided project work','Creative and technical skills','Support as you learn'].map(item=><div key={item} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-semibold"><BadgeCheck className="h-5 w-5 shrink-0 text-emerald-300"/>{item}</div>)}</div><Button asChild className="mt-8 rounded-full bg-amber-300 px-6 font-bold text-blue-950 hover:bg-amber-200"><Link to="/courses">Find a course <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div><div className="grid grid-cols-2 gap-3"><img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85" alt="Learners working with computers" loading="lazy" className="col-span-2 aspect-[16/9] w-full rounded-2xl object-cover"/><img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=700&q=85" alt="Team collaboration" loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover"/><img src="https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=700&q=85" alt="Technology teamwork" loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover"/></div></div></section>;
}

function WhyNavstar() {
 const reasons=[{icon:GraduationCap,title:'Practical learning',text:'Training built around doing, creating and solving real tasks.'},{icon:BriefcaseBusiness,title:'A wide range of services',text:'Digital, academic, creative and professional support in one place.'},{icon:ShieldCheck,title:'Clear guidance',text:'Friendly help to understand processes and use technology confidently.'},{icon:Zap,title:'Flexible access',text:'Explore services online and connect with the team for in-person support.'}];
 return <section className="bg-white py-16"><div className="container mx-auto px-4 sm:px-6 lg:px-8"><div className="mx-auto max-w-3xl text-center"><p className="text-xs font-extrabold uppercase tracking-[.28em] text-blue-700">Why choose Navstar</p><h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">More than a digital service point.</h2><p className="mt-4 text-base leading-7 text-slate-600">A practical partner for learning, solving problems and moving forward with technology.</p></div><div className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{reasons.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-950 text-amber-300"><Icon className="h-5 w-5"/></span><h3 className="mt-5 font-black text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div></section>;
}

function Announcements() {
 const [posts,setPosts]=useState<PublicPost[]>([]);
 useEffect(()=>{let active=true;fetch('/api/public-content?type=news',{cache:'no-store'}).then(r=>r.ok?r.json() as Promise<{posts?:PublicPost[]}>:null).then(data=>{if(active)setPosts((data?.posts||[]).slice(0,3));}).catch(()=>undefined);return()=>{active=false};},[]);
 if(!posts.length)return null;
 return <section className="bg-slate-50 py-16"><div className="container mx-auto px-4 sm:px-6 lg:px-8"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[.25em] text-blue-700">From Navstar</p><h2 className="mt-2 text-3xl font-black text-slate-950">Latest announcements</h2></div><Link to="/news" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700">All updates <ArrowRight className="h-4 w-4"/></Link></div><div className="grid gap-4 md:grid-cols-3">{posts.map(post=><article key={post.slug} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><CalendarDays className="h-5 w-5 text-blue-700"/><h3 className="mt-4 text-lg font-black text-slate-950">{post.title}</h3>{post.summary&&<p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{post.summary}</p>}<Link to="/news" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700">Read update <ArrowRight className="h-4 w-4"/></Link></article>)}</div></div></section>;
}

function TrustedPlatforms() {
 const platforms=[['HELB','https://www.helb.co.ke/'],['KUCCPS','https://kuccps.net/'],['KRA iTax','https://itax.kra.go.ke/'],['eCitizen','https://www.ecitizen.go.ke/'],['NTSA','https://www.ntsa.go.ke/']];
 return <section className="border-y border-slate-100 bg-white py-12"><div className="container mx-auto px-4 text-center sm:px-6 lg:px-8"><p className="text-xs font-extrabold uppercase tracking-[.25em] text-slate-500">Useful official platforms</p><h2 className="mt-2 text-xl font-black text-slate-950">Connect to essential online services</h2><div className="mt-7 flex flex-wrap justify-center gap-3">{platforms.map(([name,url])=><a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800">{name}<ExternalLink className="h-3.5 w-3.5"/></a>)}</div><p className="mt-4 text-xs text-slate-500">External platforms are operated by their respective organisations. Navstar provides guidance where requested.</p></div></section>;
}

function BookingContact() {
 const [location,setLocation]=useState({physicalAddress:'Bungoma, Kenya',mapListingUrl:'https://www.google.com/maps/search/?api=1&query=Navstar+Digital+Bungoma+Kenya',mapEmbedUrl:'https://www.google.com/maps?q=Navstar%20Digital%2C%20Bungoma%2C%20Kenya&output=embed'});
 useEffect(()=>{let active=true;fetch('/api/public-location',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(active&&data?.location)setLocation(current=>({...current,...data.location}));}).catch(()=>undefined);return()=>{active=false};},[]);
 const message=encodeURIComponent('Hello Navstar Digital Hub, I would like to enquire about booking a service. Please guide me.');
 return <section className="bg-[#071b37] py-16 text-white"><div className="container mx-auto grid gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_.9fr] lg:px-8"><div><p className="text-xs font-extrabold uppercase tracking-[.28em] text-amber-300">Bookings & enquiries</p><h2 className="mt-4 text-3xl font-black sm:text-4xl">Tell us what you need. Let’s make it happen.</h2><p className="mt-5 max-w-xl text-base leading-8 text-blue-100">Contact our team to ask about a service, request a quotation or discuss a training opportunity. We’ll help you identify the next step.</p><div className="mt-8 flex flex-wrap gap-3"><Button asChild className="rounded-full bg-amber-300 px-6 font-bold text-blue-950 hover:bg-amber-200"><a href={`https://wa.me/254797688576?text=${message}`} target="_blank" rel="noreferrer">Book / enquire on WhatsApp <ArrowRight className="ml-2 h-4 w-4"/></a></Button><Button asChild variant="outline" className="rounded-full border-white/30 bg-white/5 px-6 text-white hover:bg-white/10 hover:text-white"><Link to="/services">Browse service catalogue</Link></Button></div></div><div className="rounded-2xl border border-white/15 bg-white/[.07] p-6 backdrop-blur"><h3 className="text-xl font-black">Visit or contact us</h3><div className="mt-6 space-y-5 text-sm"><a href="tel:+254797688576" className="flex items-start gap-3 text-blue-50 hover:text-amber-200"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"/>+254 797 688 576</a><a href="tel:+254706637485" className="flex items-start gap-3 text-blue-50 hover:text-amber-200"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"/>+254 706 637 485</a><a href="mailto:navstardigitalhub@gmail.com" className="flex items-start gap-3 break-all text-blue-50 hover:text-amber-200"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"/>navstardigitalhub@gmail.com</a><div className="flex items-start gap-3 text-blue-50"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"/>{location.physicalAddress}</div></div><div className="mt-7 overflow-hidden rounded-2xl border border-white/15 bg-white shadow-xl">
      <div className="flex items-center justify-between gap-3 bg-blue-950 px-4 py-3 text-white">
       <div><p className="text-sm font-extrabold">Find Navstar Digital Hub</p><p className="mt-0.5 text-xs text-blue-200">Live Google Maps location</p></div>
       <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">Map</span>
      </div>
      <iframe
       title="Live Google Map showing Navstar Digital Hub"
       src={location.mapEmbedUrl}
       className="h-64 w-full sm:h-72"
       loading="lazy"
       referrerPolicy="no-referrer-when-downgrade"
       allowFullScreen
      />
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600">
       <span>Navstar Digital · {location.physicalAddress}</span>
       <a href={location.mapListingUrl} target="_blank" rel="noreferrer" className="shrink-0 font-bold text-blue-800 hover:text-emerald-700">Directions <ExternalLink className="inline h-3 w-3"/></a>
      </div>
     </div></div></div></section>;
}

export function HomePage() {
 return <main className="overflow-hidden bg-white">
  <Hero />
  <section className="relative z-10 -mt-1 border-b border-slate-100 bg-white py-5 sm:py-6">
   <div className="container mx-auto grid gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
    {[{icon:BadgeCheck,label:'Practical support',sub:'Real-world digital help'},{icon:Cpu,label:'Technology skills',sub:'From basics to advanced'},{icon:ShieldCheck,label:'Safer digital use',sub:'Guidance with care'},{icon:Zap,label:'Innovation mindset',sub:'Learn, build and improve'}].map(({icon:Icon,label,sub},i)=><div key={label} className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-gradient-to-br from-white to-slate-50 p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
     <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${i===2?'bg-emerald-50 text-emerald-700':i===3?'bg-amber-50 text-amber-700':'bg-blue-50 text-blue-700'}`}><Icon className="h-5 w-5"/></span>
     <div><p className="text-sm font-extrabold text-slate-900">{label}</p><p className="mt-0.5 text-xs text-slate-500">{sub}</p></div>
    </div>)}
   </div>
  </section>
  <QuickServices />
  <FeaturedCourses />
  <CampusLife />
  <FounderSection />
  <Announcements />
  <Gallery preview />
  <TrustedPlatforms />
  <HomeFaqSection />
  <BookingContact />
 </main>;
}
