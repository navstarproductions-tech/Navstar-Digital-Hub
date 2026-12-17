import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Award, BookOpen, Camera, CheckCircle2, Clock3, Code2,
  GraduationCap, Globe, Mail, MapPin, MessageCircle, Monitor, Phone,
  Printer, ShieldCheck, Sparkles, Users, Wrench, Zap, CalendarDays,
  FileText, Laptop, ChevronDown, Star
} from 'lucide-react';
import type { Course } from '@/types';
import { INITIAL_COURSES } from '@/data/courses';
import { Hero } from '@/components/home/Hero';
import { Gallery } from '@/components/home/Gallery';

type Service = { id: string; name: string; category: string; price?: string; priceAmount?: number | null; reference?: string };
type PublicPost = { slug: string; title: string; summary: string; body: string; venue?: string; startsAt?: string | null; publishedAt?: string | null };
type GalleryImage = { id: string; url: string; altText: string };

const platformLinks = [
  { name: 'HELB', detail: 'Higher education funding support', icon: GraduationCap },
  { name: 'KUCCPS', detail: 'Course placement and revision support', icon: BookOpen },
  { name: 'KRA', detail: 'Tax and PIN-related online services', icon: FileText },
  { name: 'eCitizen', detail: 'Guided access to government services', icon: Globe },
];

const faqs = [
  { q: 'Which computer and technology courses can I take?', a: 'Explore the current course catalogue for computer programming, advanced programming, web design, graphic design, automation and robotics, video editing, HTML and CSS, computer maintenance, Python and other listed programmes.' },
  { q: 'Can I get help with online applications?', a: 'Yes. Navstar provides guided digital support. Visit Services to see the currently published service catalogue and request the assistance you need.' },
  { q: 'How do I enrol for a course?', a: 'Open Courses, choose an available programme and follow its enrolment instructions. Intake dates and availability are shown when configured.' },
  { q: 'Can I request printing or other cyber services?', a: 'Yes. Browse the Services page, add the services you need and follow the order instructions. Some specialised services may require a quotation.' },
  { q: 'How can I contact Navstar?', a: 'Call or WhatsApp +254 797 688 576, use the secondary line +254 706 637 485, or email navstardigitalhub@gmail.com.' },
];

const sectionTitle = 'text-3xl font-black tracking-tight text-slate-950 sm:text-4xl';
const sectionEyebrow = 'text-[11px] font-extrabold uppercase tracking-[.24em] text-emerald-700';

function SectionHeading({ eyebrow, title, description, light = false }: { eyebrow: string; title: string; description?: string; light?: boolean }) {
  return <div className="mb-8 text-center"><p className={light ? 'text-[11px] font-extrabold uppercase tracking-[.24em] text-amber-300' : sectionEyebrow}>{eyebrow}</p><h2 className={`mt-2 ${sectionTitle} ${light ? 'text-white' : ''}`}>{title}</h2>{description && <p className={`mx-auto mt-3 max-w-2xl text-sm leading-7 ${light ? 'text-slate-300' : 'text-slate-600'}`}>{description}</p>}</div>;
}

function formatFee(price: number) {
  return price > 0 ? 'KSh ' + price.toLocaleString('en-KE', { maximumFractionDigits: 2 }) : 'Fee to be confirmed';
}

export function HomeContent() {
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [services, setServices] = useState<Service[]>([]);
  const [news, setNews] = useState<PublicPost[]>([]);
  const [events, setEvents] = useState<PublicPost[]>([]);
  const [photos, setPhotos] = useState<GalleryImage[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/courses', { cache: 'no-store' }).then(async r => r.ok ? r.json() as Promise<{ courses?: Course[] }> : null).catch(() => null),
      fetch('/api/services', { cache: 'no-store' }).then(async r => r.ok ? r.json() as Promise<{ services?: Service[] }> : null).catch(() => null),
      fetch('/api/public-content?type=news', { cache: 'no-store' }).then(async r => r.ok ? r.json() as Promise<{ posts?: PublicPost[] }> : null).catch(() => null),
      fetch('/api/public-content?type=event', { cache: 'no-store' }).then(async r => r.ok ? r.json() as Promise<{ posts?: PublicPost[] }> : null).catch(() => null),
      fetch('/api/gallery', { cache: 'no-store' }).then(async r => r.ok ? r.json() as Promise<{ images?: GalleryImage[] }> : null).catch(() => null),
    ]).then(([courseData, serviceData, newsData, eventData, galleryData]) => {
      if (!active) return;
      if (courseData?.courses?.length) {
        const known = new Set(INITIAL_COURSES.map(c => c.id));
        if (courseData.courses.some(c => known.has(c.id))) setCourses(courseData.courses.map(c => ({ ...c, image: c.image || INITIAL_COURSES.find(x => x.id === c.id)?.image || '' })));
      }
      setServices(serviceData?.services || []);
      setNews(newsData?.posts || []);
      setEvents(eventData?.posts || []);
      setPhotos(galleryData?.images || []);
    });
    return () => { active = false; };
  }, []);

  const featuredCourses = useMemo(() => courses.slice(0, 6), [courses]);
  const featuredServices = useMemo(() => services.slice(0, 8), [services]);
  const highlights = [
    { value: courses.length.toString(), label: 'Listed learning programmes', icon: GraduationCap },
    { value: services.length.toString(), label: 'Published digital services', icon: Wrench },
    { value: photos.length.toString(), label: 'Approved gallery photos', icon: Camera },
    { value: (news.length + events.length).toString(), label: 'Published updates & events', icon: CalendarDays },
  ];

  return <main className="overflow-hidden bg-white">
    <Hero />

    <section id="welcome" className="relative overflow-hidden bg-slate-900 px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.22em] text-emerald-300">Welcome to Navstar</p>
          <h2 className="mt-3 font-[DM_Serif_Display] text-3xl leading-tight text-white sm:text-4xl">Your complete <span className="text-emerald-300">digital</span> partner</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">Navstar Digital Hub brings together practical technology training, cyber and online services, creative work and digital solutions. We help learners, individuals and organisations build confidence and get useful work done in a connected world.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[.05] p-4"><Globe className="h-6 w-6 text-emerald-300"/><h3 className="mt-3 text-sm font-bold">Our mission</h3><p className="mt-1 text-xs leading-6 text-slate-300">Make digital knowledge, practical skills and dependable online support more accessible.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/[.05] p-4"><Zap className="h-6 w-6 text-sky-300"/><h3 className="mt-3 text-sm font-bold">Our vision</h3><p className="mt-1 text-xs leading-6 text-slate-300">Grow as a trusted centre for digital learning, technology and practical innovation.</p></div>
          </div>
          <Link to="/about" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200">Discover our story <ArrowRight className="h-4 w-4"/></Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 overflow-hidden rounded-2xl border border-white/10"><img src="https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1000&q=85" alt="Learners working together in a learning environment" loading="lazy" className="h-52 w-full object-cover sm:h-64"/></div>
          <div className="overflow-hidden rounded-xl"><img src="https://images.unsplash.com/photo-1553877522-43269d4ea984?w=600&q=85" alt="Digital collaboration" loading="lazy" className="h-28 w-full object-cover sm:h-36"/></div>
          <div className="overflow-hidden rounded-xl"><img src="https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=600&q=85" alt="Creative digital work" loading="lazy" className="h-28 w-full object-cover sm:h-36"/></div>
        </div>
      </div>
    </section>

    <section className="border-b border-slate-100 bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 lg:grid-cols-4">
        {highlights.map(({ value, label, icon: Icon }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><Icon className="h-5 w-5 text-blue-700"/><p className="mt-3 text-2xl font-black text-slate-950">{value}</p><p className="mt-1 text-xs font-semibold leading-5 text-slate-500">{label}</p></div>)}
      </div>
      <p className="mx-auto mt-3 max-w-7xl text-right text-[10px] text-slate-400">Live counts from published Navstar catalogues and public content.</p>
    </section>

    <section className="bg-slate-950 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Quick services" title="Everything you need, in one place" description="Explore practical digital, cyber and creative services published in the Navstar service catalogue." light/>
        {featuredServices.length ? <div className="flex snap-x gap-3 overflow-x-auto pb-3">{featuredServices.map((service, index) => {const icons=[Printer,Monitor,FileText,Camera,Code2,Wrench,Globe,Laptop];const Icon=icons[index%icons.length];return <Link key={service.id} to="/services" className="group w-[68%] shrink-0 snap-start rounded-2xl border border-slate-700/70 bg-slate-900 p-4 transition hover:-translate-y-1 hover:border-emerald-400/60 sm:w-[36%] lg:w-[23%]"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300"><Icon className="h-5 w-5"/></span><h3 className="mt-4 text-sm font-bold text-white">{service.name}</h3><p className="mt-1 text-xs text-slate-400">{service.category}</p><p className="mt-3 text-xs font-bold text-emerald-300">{service.price || 'View service details'} <ArrowRight className="ml-1 inline h-3 w-3 transition group-hover:translate-x-1"/></p></Link>;})}</div> : <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">Published services will appear here as the catalogue is made available.</div>}
        <div className="mt-6 text-center"><Link to="/services" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg">View all services <ArrowRight className="h-4 w-4"/></Link></div>
      </div>
    </section>

    <section className="bg-slate-900 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Featured courses" title="Build skills for the digital era" description="Explore the current Navstar course catalogue, including programme descriptions, fees and duration."/>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{featuredCourses.map(course=><article key={course.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950 shadow-sm transition hover:-translate-y-1 hover:border-emerald-400/50"><div className="h-24 overflow-hidden bg-slate-800 sm:h-28"><img src={course.image || '/Navstar_Official_Logo.jpg'} alt={course.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/></div><div className="flex flex-1 flex-col p-3"><h3 className="line-clamp-2 min-h-10 text-xs font-extrabold leading-5 text-white sm:text-sm">{course.title}</h3><p className="mt-2 text-[10px] text-slate-400">{course.duration || 'Duration to be confirmed'}</p><p className="mt-1 text-xs font-bold text-amber-300">{formatFee(Number(course.price)||0)}</p><Link to="/courses" className="mt-auto pt-3 text-[11px] font-bold text-emerald-300">Course details →</Link></div></article>)}</div>
        <div className="mt-6 text-center"><Link to="/courses" className="inline-flex items-center gap-2 rounded-full bg-blue-700 px-6 py-3 text-sm font-bold text-white hover:bg-blue-600">Explore all courses <ArrowRight className="h-4 w-4"/></Link></div>
      </div>
    </section>

    <section className="bg-gradient-to-br from-blue-950 via-blue-900 to-slate-950 px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Campus life" title="Learn, create and connect" description="Explore the learning community, student opportunities and digital activities around Navstar." light/>
        <div className="grid gap-4 md:grid-cols-3">
          {[{icon:Users,title:'Learning community',text:'A space to build skills, exchange ideas and grow through practical learning.',to:'/about',action:'About Navstar'},{icon:Camera,title:'Moments at the hub',text:'See approved photographs and activities shared by Navstar.',to:'/gallery',action:'Visit gallery'},{icon:MessageCircle,title:'Connect and participate',text:'Join conversations and keep up with public updates from the Navstar community.',to:'/forum',action:'Open community'}].map(item=><article key={item.title} className="rounded-2xl border border-white/15 bg-white/[.06] p-5"><item.icon className="h-7 w-7 text-amber-300"/><h3 className="mt-4 font-bold">{item.title}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-blue-100">{item.text}</p><Link to={item.to} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-300">{item.action}<ArrowRight className="h-4 w-4"/></Link></article>)}
        </div>
      </div>
    </section>

    <section className="bg-white px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div><p className={sectionEyebrow}>Student support</p><h2 className={`mt-2 ${sectionTitle}`}>Guidance at every step</h2><p className="mt-4 text-sm leading-7 text-slate-600">From choosing a programme to completing an online application, Navstar helps learners understand the available steps and find the right service. Check the current intake and speak to the team when you need assistance.</p><div className="mt-5 flex flex-wrap gap-3"><Link to="/enrollment" className="rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold text-white">Start an application</Link><Link to="/courses" className="rounded-full border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700">Browse courses</Link></div></div>
        <div className="rounded-3xl bg-gradient-to-br from-emerald-50 to-blue-50 p-6"><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl bg-white p-4 shadow-sm"><GraduationCap className="h-6 w-6 text-emerald-700"/><p className="mt-3 text-sm font-bold text-slate-900">Course guidance</p><p className="mt-1 text-xs leading-5 text-slate-500">Review course information before choosing a programme.</p></div><div className="rounded-2xl bg-white p-4 shadow-sm"><ShieldCheck className="h-6 w-6 text-blue-700"/><p className="mt-3 text-sm font-bold text-slate-900">Secure student access</p><p className="mt-1 text-xs leading-5 text-slate-500">Use the official student gateway for your learning records.</p></div></div></div>
      </div>
    </section>

    <section className="bg-slate-50 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Why choose Navstar?" title="Practical support. Useful skills. Real solutions." description="A focused approach to learning and digital service delivery."/>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{['Practical, skills-focused technology learning','A broad catalogue of digital and cyber services','Guided support for online processes','Creative, web and technology solutions','Accessible communication and customer support','A growing digital learning and service platform'].map((item,i)=><div key={item} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"/><p className="text-sm font-semibold leading-6 text-slate-700">{item}</p></div>)}</div>
      </div>
    </section>

    <section className="bg-slate-950 px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="The Navstar experience" title="Learn. Build. Get things done." description="Explore the different ways Navstar brings digital learning and services together." light/>
        <div className="grid gap-4 md:grid-cols-3">{[{icon:BookOpen,title:'Learn new skills',text:'Explore structured courses and practical learning opportunities.',to:'/courses'},{icon:Wrench,title:'Get digital support',text:'Find published services and request the assistance you need.',to:'/services'},{icon:Code2,title:'Create and innovate',text:'Discover technology, web, programming and creative solutions.',to:'/about'}].map(item=><Link key={item.title} to={item.to} className="rounded-2xl border border-white/10 bg-white/[.05] p-5 transition hover:border-amber-300/50 hover:bg-white/[.08]"><item.icon className="h-7 w-7 text-amber-300"/><h3 className="mt-4 font-bold">{item.title}</h3><p className="mt-2 text-sm leading-6 text-slate-300">{item.text}</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-300">Explore <ArrowRight className="h-4 w-4"/></span></Link>)}</div>
      </div>
    </section>

    <Gallery preview />

    <section className="bg-gradient-to-r from-emerald-700 via-emerald-800 to-blue-900 px-4 py-12 text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-5 md:flex-row md:items-center"><div><p className="text-xs font-extrabold uppercase tracking-[.22em] text-amber-200">Book a service</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Need help with a digital task?</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50">Browse the service catalogue, select what you need and submit your request through Navstar.</p></div><Link to="/services" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-amber-300 px-6 py-3 text-sm font-extrabold text-blue-950 shadow-lg hover:bg-amber-200">Browse services <ArrowRight className="h-4 w-4"/></Link></div>
    </section>

    <section className="bg-white px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className={sectionEyebrow}>Latest news & updates</p><h2 className={`mt-2 ${sectionTitle}`}>What is happening at Navstar</h2></div><Link to="/news" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700">All updates <ArrowRight className="h-4 w-4"/></Link></div>
        {news.length ? <div className="grid gap-4 md:grid-cols-3">{news.slice(0,3).map(post=><article key={post.slug} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Official update</p><h3 className="mt-2 text-lg font-black text-slate-900">{post.title}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{post.summary || post.body}</p><p className="mt-4 text-xs text-slate-400">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('en-KE') : 'Navstar Digital Hub'}</p></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-7 text-center text-sm text-slate-500">New public announcements will appear here when published.</div>}
      </div>
    </section>

    <section className="bg-slate-950 px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Upcoming events" title="Stay connected" description="Official events and meetings published by Navstar Digital Hub." light/>
        {events.length ? <div className="grid gap-4 md:grid-cols-3">{events.slice(0,3).map(event=><article key={event.slug} className="rounded-2xl border border-white/10 bg-white/[.05] p-5"><CalendarDays className="h-6 w-6 text-amber-300"/><h3 className="mt-3 font-bold">{event.title}</h3>{event.startsAt&&<p className="mt-2 text-xs text-emerald-300">{new Date(event.startsAt).toLocaleString('en-KE',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Nairobi'})}</p>}<p className="mt-2 text-sm leading-6 text-slate-300">{event.summary}</p>{event.venue&&<p className="mt-2 text-xs text-slate-400">{event.venue}</p>}</article>)}</div> : <div className="rounded-2xl border border-dashed border-white/20 p-7 text-center text-sm text-slate-400">New events will appear here when published.</div>}
        <div className="mt-6 text-center"><Link to="/events" className="inline-flex items-center gap-2 text-sm font-bold text-amber-300">View events <ArrowRight className="h-4 w-4"/></Link></div>
      </div>
    </section>

    <section className="bg-slate-50 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl"><SectionHeading eyebrow="Platforms we help you access" title="Digital services, made easier" description="Get guided support for selected public and education-related online platforms."/>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{platformLinks.map(({name,detail,icon:Icon})=><div key={name} className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm"><Icon className="mx-auto h-7 w-7 text-blue-700"/><h3 className="mt-3 font-black text-slate-900">{name}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p></div>)}</div>
      </div>
    </section>

    <section className="bg-white px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-4xl"><SectionHeading eyebrow="Frequently asked questions" title="How can we help?"/>
        <div className="space-y-3">{faqs.map((faq,index)=><details key={faq.q} className="group rounded-xl border border-slate-200 bg-slate-50 p-4 open:bg-white open:shadow-sm"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900">{faq.q}<ChevronDown className="h-4 w-4 shrink-0 text-blue-700 transition group-open:rotate-180"/></summary><p className="mt-3 pr-6 text-sm leading-7 text-slate-600">{faq.a}</p></details>)}</div>
      </div>
    </section>

    <section className="bg-gradient-to-br from-blue-950 via-blue-900 to-slate-950 px-4 py-14 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1fr_.9fr] md:items-center">
        <div><p className="text-xs font-extrabold uppercase tracking-[.22em] text-amber-300">Get in touch</p><h2 className="mt-2 font-[DM_Serif_Display] text-3xl sm:text-4xl">Let’s make your next digital step easier.</h2><p className="mt-4 max-w-xl text-sm leading-7 text-blue-100">Talk to Navstar about courses, cyber services, online applications, creative work or technology solutions.</p><div className="mt-6 space-y-3 text-sm"><a href="tel:+254797688576" className="flex items-center gap-3 text-white hover:text-amber-300"><Phone className="h-4 w-4 text-emerald-300"/>+254 797 688 576</a><a href="https://wa.me/254797688576" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-white hover:text-amber-300"><MessageCircle className="h-4 w-4 text-emerald-300"/>WhatsApp Navstar</a><a href="mailto:navstardigitalhub@gmail.com" className="flex items-center gap-3 text-white hover:text-amber-300"><Mail className="h-4 w-4 text-emerald-300"/>navstardigitalhub@gmail.com</a><p className="flex items-center gap-3 text-blue-100"><MapPin className="h-4 w-4 text-emerald-300"/>P.O. Box 546-50200, Bungoma, Kenya</p></div></div>
        <div className="rounded-3xl border border-white/15 bg-white/[.06] p-6 backdrop-blur"><Sparkles className="h-8 w-8 text-amber-300"/><h3 className="mt-4 text-xl font-black">NAVSTAR DIGITAL HUB</h3><p className="mt-1 text-sm font-semibold tracking-wider text-amber-300">HOME OF TECHNOCRATS</p><p className="mt-4 text-sm leading-7 text-blue-100">Technology training, digital services and practical solutions — brought together in one place.</p><div className="mt-6 flex flex-wrap gap-3"><Link to="/courses" className="rounded-full bg-amber-300 px-5 py-3 text-xs font-extrabold text-blue-950">Explore courses</Link><Link to="/services" className="rounded-full border border-white/30 px-5 py-3 text-xs font-bold text-white">Our services</Link></div></div>
      </div>
    </section>
  </main>;
}
