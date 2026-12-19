import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Award, BookOpen, Camera, CheckCircle2, ChevronDown,
  ChevronRight, Clock, Globe, GraduationCap, Image as ImageIcon, Mail,
  MapPin, MessageCircle, Minus, Monitor, Phone, Plus, Quote, ShieldCheck, Sparkles,
  TrendingUp, Users, Vote, Wrench, Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Course } from '@/types';
import { INITIAL_COURSES } from '@/data/courses';
import CampusScene from '@/components/home/CampusScenes';

type Service = { id?: string; name: string; category?: string; description?: string; price?: string; priceAmount?: number | null };
type PublicPost = { slug?: string; title: string; summary?: string; description?: string; body?: string; startsAt?: string | null; publishedAt?: string | null; venue?: string };
type GalleryImage = { id: string; url?: string; photo_url?: string; title?: string; altText?: string; description?: string; category?: string };

const QUICK_SERVICES = [
  { icon: '🖨', title: 'Printing & Photocopying', desc: 'High-quality prints, binding, lamination' },
  { icon: '💻', title: 'Computer Training', desc: 'Packages, Excel, Accounting, Coding' },
  { icon: '📄', title: 'HELB Applications', desc: 'Fast, accurate, guided process' },
  { icon: '🎓', title: 'KUCCPS Services', desc: 'Course selection & revision help' },
  { icon: '📘', title: 'KRA & eCitizen', desc: 'PIN registration, tax returns' },
  { icon: '📱', title: 'CV & Cover Letters', desc: 'Professional writing & design' },
  { icon: '🎨', title: 'Graphic Design', desc: 'Logos, banners, branding work' },
  { icon: '📊', title: 'Research Support', desc: 'Excel, SPSS, data analysis' },
  { icon: '📷', title: 'Passport Photos', desc: 'Instant professional photos' },
  { icon: '🌐', title: 'Website Development', desc: 'Custom websites & apps' },
  { icon: '🧾', title: 'Emergency Certificate', desc: 'Same-day computer certificates', tab: 'certificate' },
  { icon: '🖥', title: 'Web Design & Planning', desc: 'Websites, domains, hosting & online shops', tab: 'web' },
  { icon: '🎓', title: 'LMS Hire', desc: 'Learning management systems for schools', tab: 'lms' },
  { icon: '🧑‍🏫', title: 'ICT Training', desc: 'Team training & benchmarking visits', tab: 'training' },
];

const WHY_US = [
  'Affordable fees & installment options', 'Expert certified trainers',
  'Fast & reliable online applications', 'Modern, well-equipped computer lab',
  'Friendly & personalized support', 'High-quality printing services',
  'Recognized certificates awarded', 'Student-centered learning approach',
  'Both physical & online classes', 'Job placement assistance',
];

const TESTIMONIALS = [
  { name: 'Alice Mwende', role: 'Computer Packages Graduate', text: 'Best training center in the region! The tutors are highly skilled and very helpful. I landed a job within 2 months of completing my course.', avatar: 'A' },
  { name: 'James Kiplagat', role: 'Cybersecurity Student', text: 'The hands-on approach here is amazing. I practiced on real equipment and the certificate is recognized everywhere I apply.', avatar: 'J' },
  { name: 'Fatuma Ahmed', role: 'Graphic Design Graduate', text: 'Affordable fees with great quality. Navstar Digital Hub truly lives up to the slogan — Home of Technocrats!', avatar: 'F' },
  { name: 'Brian Otieno', role: 'HELB Client', text: 'They helped me apply for HELB in less than 30 minutes. Fast, accurate, and the staff were so patient with me!', avatar: 'B' },
];

const FAQS = [
  { q: 'Do you offer certificates upon completion?', a: 'Course completion and certificate information is provided with each programme. Check the current course details before enrolling.' },
  { q: 'Can you help with HELB applications?', a: 'Yes. Navstar provides guided support for HELB applications and related student online services.' },
  { q: 'Do you print research projects?', a: 'Yes. Printing, photocopying, binding and related document services are available.' },
  { q: 'Do you train complete beginners?', a: 'Yes. Course options are available for learners building their digital skills from the beginning.' },
  { q: 'Can I pay fees in installments?', a: 'Payment arrangements depend on the programme. Contact Navstar to confirm the current options.' },
  { q: 'Do you offer online classes?', a: 'Learning mode depends on the programme. Contact the team for current physical and online options.' },
];

const PLATFORMS = [
  { name: 'HELB', desc: 'Higher Education Loans Board', url: 'https://www.hef.co.ke/' },
  { name: 'KUCCPS', desc: 'University & college placement', url: 'https://kuccps.net/' },
  { name: 'eCitizen', desc: 'Government services portal', url: 'https://www.ecitizen.go.ke/' },
  { name: 'KRA', desc: 'Kenya Revenue Authority', url: 'https://www.kra.go.ke/' },
  { name: 'SHA', desc: 'Social Health Authority', url: 'https://sha.go.ke/' },
  { name: 'NEMIS', desc: 'National Education Management Information System', url: 'https://nemis.education.go.ke/' },
  { name: 'Navstar Analytics', desc: 'Data, insight and impact for schools', url: 'https://erp.navstardigitalhub.co.ke/login' },
];

const HERO_IMAGES = [
  'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1562408590-e32931084e23?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=60',
  'https://images.unsplash.com/photo-1516321165247-4aa89a48be28?auto=format&fit=crop&w=1200&q=60',
];

function SectionBadge({ children, tone = 'green' }: { children: ReactNode; tone?: string }) {
  const tones: Record<string, string> = {
    green: 'bg-green-500/15 border-green-500/30 text-green-400',
    blue: 'bg-blue-500/15 border-blue-500/30 text-blue-400',
    purple: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
    amber: 'bg-amber-500/15 border-amber-400/30 text-amber-300',
    cyan: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300',
    red: 'bg-red-500/15 border-red-500/30 text-red-300',
  };
  return <span className={`inline-flex items-center rounded-full border px-4 py-1.5 text-xs ${tones[tone] || tones.green} font-[Satisfy] text-sm`}>{children}</span>;
}

function SectionTitle({ badge, title, accent, description, tone = 'green' }: { badge: string; title: string; accent?: string; description?: string; tone?: string }) {
  return <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mb-10 text-center">
    <SectionBadge tone={tone}>{badge}</SectionBadge>
    <h2 className="mt-3 font-[DM_Serif_Display] text-3xl font-bold text-white sm:text-4xl">{title} {accent && <span className="bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">{accent}</span>}</h2>
    {description && <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
  </motion.div>;
}

function HeroSection() {
  const [bgIdx, setBgIdx] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);
  const scenes = ['Our Humble Beginnings', 'Growing Every Intake', 'Going Fully Digital', 'A Community of Technocrats', 'Milestones & Achievements'];
  const sceneThemes = ['Founding', 'Growth', 'Technology', 'Community', 'Milestone'] as const;
  useEffect(() => {
    const bg = window.setInterval(() => setBgIdx(i => (i + 1) % HERO_IMAGES.length), 5000);
    const scene = window.setInterval(() => setSceneIdx(i => (i + 1) % scenes.length), 6500);
    return () => { window.clearInterval(bg); window.clearInterval(scene); };
  }, []);
  return <section id="home" className="relative flex min-h-[700px] flex-col overflow-hidden border-b border-amber-300/30 bg-gradient-to-br from-[#073b4c] via-[#0b3655] to-[#102a43] text-white lg:min-h-[calc(100vh-72px)]">
    <AnimatePresence mode="wait">
      <motion.div key={bgIdx} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.5 }} className="absolute inset-0">
        <img src={HERO_IMAGES[bgIdx]} alt="" loading={bgIdx === 0 ? "eager" : "lazy"} fetchPriority={bgIdx === 0 ? "high" : "auto"} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#062c3d]/75 via-[#082f49]/65 to-[#071d32]/95" />
      </motion.div>
    </AnimatePresence>
    <div className="relative z-10 flex flex-1 items-center px-5 pb-16 pt-28 sm:px-8 md:px-12 lg:px-20">
      <div className="grid w-full items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .7 }}>
          <div className="mb-6 flex items-center gap-4">
            <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub" className="h-14 w-14 shrink-0 rounded-full bg-white object-contain p-1 shadow-xl ring-1 ring-amber-400/40 sm:h-16 sm:w-16" />
            <div>
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[.4em] text-cyan-300 sm:text-xs">Welcome to</p>
              <h1 className="font-[Abril_Fatface] text-2xl leading-none text-white sm:text-4xl">Navstar Digital Hub</h1>
              <p className="font-[Satisfy] text-sm text-green-400 sm:text-xl">- Home of Technocrats -</p>
            </div>
          </div>
          <SectionBadge><Sparkles className="mr-1.5 h-3 w-3" /> Premier Digital Hub</SectionBadge>
          <h2 className="mb-5 mt-5 leading-[1.02]">
            <span className="block font-[DM_Serif_Display] text-2xl font-light italic tracking-wide text-slate-300 sm:text-4xl">Empowering</span>
            <span className="block bg-gradient-to-r from-green-400 via-emerald-300 to-blue-400 bg-clip-text py-1 font-[Abril_Fatface] text-5xl text-transparent sm:text-7xl">Education</span>
            <span className="block font-[DM_Serif_Display] text-3xl text-slate-100 sm:text-5xl">&amp; Digital Skills</span>
            <span className="mt-2 block font-[Satisfy] text-xl text-amber-300 sm:text-2xl">for the smart online era</span>
          </h2>
          <p className="mb-7 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">We provide professional computer training, cyber services, online applications, printing, branding, digital solutions, and academic support for students, institutions, and the community.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild className="rounded-xl bg-gradient-to-r from-green-600 to-green-500 px-6 py-6 text-sm font-semibold text-white shadow-lg shadow-green-900/40 hover:from-green-500 hover:to-green-400"><Link to="/courses"><GraduationCap className="mr-2 h-4 w-4" />Join Computer Classes</Link></Button>
            <Button asChild variant="outline" className="rounded-xl border-amber-400/50 bg-amber-400/10 px-6 py-6 text-sm text-amber-200 hover:bg-amber-400/20"><Link to="/enrollment">Enroll Now <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .7, delay: .15 }} className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-emerald-500/25 via-transparent to-amber-400/15 blur-2xl" />
          <div className="relative h-[360px] overflow-hidden rounded-3xl border border-white/15 bg-slate-900/70 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:h-[420px] sm:p-8 xl:h-[520px]">
            <div className="h-1 bg-gradient-to-r from-blue-600 via-emerald-500 to-amber-400" />
            <div className="flex items-center justify-between pt-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[.25em] text-cyan-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />Live Schematic</span>
              <span className="font-[Satisfy] text-xs text-amber-300 sm:text-sm">Home of Technocrats</span>
            </div>
            <div className="relative flex h-[230px] items-center justify-center overflow-hidden sm:h-[280px]">
              <AnimatePresence mode="wait">
                <motion.div key={sceneIdx} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: .5 }} className="w-full">
                  <div className="mx-auto max-w-md rounded-2xl border border-white/5 bg-slate-950/35 px-5 py-4 shadow-inner">
                    <CampusScene theme={sceneThemes[sceneIdx]} />
                  </div>
                  <p className="mt-4 text-center font-[Abril_Fatface] text-xl text-white sm:text-2xl">{scenes[sceneIdx]}</p>
                  <p className="mt-1 text-center font-[Satisfy] text-sm text-emerald-300">The Navstar story — live scenes</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div><p className="text-xs font-bold uppercase tracking-widest text-slate-300">Simhad HSS</p><p className="mt-1 text-[10px] text-amber-300">CEO • Manager • Owner</p></div>
              <div className="flex gap-1.5">{scenes.map((_, i) => <button key={i} aria-label={`Show scene ${i + 1}`} onClick={() => setSceneIdx(i)} className={`h-1.5 rounded-full transition-all ${i === sceneIdx ? 'w-6 bg-emerald-400' : 'w-1.5 bg-white/30'}`} />)}</div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
    <motion.div animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 2 }} className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/40"><ChevronDown className="h-6 w-6" /></motion.div>
    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">{HERO_IMAGES.map((_, i) => <button key={i} aria-label={`Background ${i + 1}`} onClick={() => setBgIdx(i)} className={`h-1.5 rounded-full transition-all ${i === bgIdx ? 'w-6 bg-green-400' : 'w-1.5 bg-white/30'}`} />)}</div>
  </section>;
}

export function HomeContent() {
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [services, setServices] = useState<Service[]>([]);
  const [news, setNews] = useState<PublicPost[]>([]);
  const [events, setEvents] = useState<PublicPost[]>([]);
  const [photos, setPhotos] = useState<GalleryImage[]>([]);
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  const [booking, setBooking] = useState({ name: '', phone: '', email: '', service: '', date: '', message: '' });
  const [bookingSent, setBookingSent] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);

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
      if (courseData?.courses?.length) setCourses(courseData.courses.map(c => ({ ...c, image: c.image || INITIAL_COURSES.find(x => x.id === c.id)?.image || '' })));
      setServices(serviceData?.services || []);
      setNews(newsData?.posts || []);
      setEvents(eventData?.posts || []);
      setPhotos(galleryData?.images || []);
    });
    return () => { active = false; };
  }, []);

  const courseCards = useMemo(() => courses.slice(0, 12), [courses]);
  const serviceCards = useMemo(() => services.length ? services.slice(0, 14).map(s => ({ icon: '💻', title: s.name, desc: s.description || s.category || 'Explore this Navstar service' })) : QUICK_SERVICES, [services]);
  const stats = [
    { value: courses.length ? String(courses.length) : '—', label: 'Courses Listed', icon: GraduationCap, color: 'text-green-400' },
    { value: services.length ? String(services.length) : '—', label: 'Services Listed', icon: Zap, color: 'text-blue-400' },
    { value: photos.length ? String(photos.length) : '—', label: 'Gallery Moments', icon: Camera, color: 'text-yellow-400' },
    { value: news.length + events.length ? String(news.length + events.length) : '—', label: 'News & Events', icon: Award, color: 'text-purple-400' },
  ];
  const galleryPhotos = photos.slice(0, 14);
  const waBooking = `https://wa.me/254797688576?text=${encodeURIComponent(`Hello Navstar Digital Hub. I would like to book a service. Name: ${booking.name}; Phone: ${booking.phone}; Email: ${booking.email}; Service: ${booking.service}; Preferred date: ${booking.date}; Details: ${booking.message}`)}`;

  const submitBooking = (e: FormEvent) => {
    e.preventDefault();
    if (!booking.name.trim() || !booking.phone.trim() || !booking.service) return;
    setBookingBusy(true);
    window.open(waBooking, '_blank', 'noopener,noreferrer');
    setBookingBusy(false);
    setBookingSent(true);
  };

  return <main className="min-h-screen overflow-hidden bg-slate-950">
    <HeroSection />

    <section id="about" className="relative overflow-hidden bg-slate-900 px-5 py-16">
      <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-green-500/5 blur-3xl" />
      <div className="mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
          <SectionBadge>Welcome to Navstar</SectionBadge>
          <h2 className="mb-4 mt-4 font-[DM_Serif_Display] text-3xl font-bold leading-tight text-white sm:text-4xl">Your Complete <span className="bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">Digital</span> Partner</h2>
          <p className="mb-6 text-sm leading-relaxed text-slate-400">Navstar Digital Hub is a premier computer training center and cyber hub committed to delivering professional digital skills and services. We empower individuals, students, and businesses across Kenya to thrive in the digital era.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 p-4"><Globe className="mb-2 h-8 w-8 rounded-lg bg-green-500/20 p-1.5 text-green-400" /><p className="text-sm font-semibold text-white">Our Mission</p><p className="mt-1 text-xs text-slate-400">To equip learners and communities with digital knowledge and quality online services.</p></div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 p-4"><TrendingUp className="mb-2 h-8 w-8 rounded-lg bg-blue-500/20 p-1.5 text-blue-400" /><p className="text-sm font-semibold text-white">Our Vision</p><p className="mt-1 text-xs text-slate-400">To become the leading digital learning and cyber solutions center in the region.</p></div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="space-y-3">
          <img src="https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&q=80" alt="Students in a learning environment" className="h-52 w-full rounded-2xl object-cover shadow-2xl" />
          <div className="grid grid-cols-2 gap-3"><img src="https://images.unsplash.com/photo-1553877522-43269d4ea984?w=400&q=80" alt="Digital services" className="h-28 w-full rounded-xl object-cover" /><img src="https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=400&q=80" alt="Digital work" className="h-28 w-full rounded-xl object-cover" /></div>
        </motion.div>
      </div>
    </section>

    <section className="border-y border-white/5 bg-gradient-to-r from-green-900/30 to-blue-900/30 px-5 py-14">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 md:grid-cols-4">{stats.map((s, i) => <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * .1 }} className="text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/50 bg-slate-800/60"><s.icon className={`h-5 w-5 ${s.color}`} /></div><p className={`font-[Abril_Fatface] text-3xl sm:text-4xl ${s.color}`}>{s.value}</p><p className="mt-1 text-xs text-slate-400">{s.label}</p></motion.div>)}</div>
    </section>

    <section id="services" className="relative bg-slate-950 px-5 py-16"><div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-green-950/20 to-blue-950/20" /><div className="relative z-10 mx-auto max-w-7xl"><SectionTitle badge="Quick Services" title="Everything You Need," accent="In One Place" description="From computer training to government applications — scroll sideways to explore them all." tone="blue" /><div className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">{serviceCards.map((s, i) => <motion.div key={s.title + i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * .04 }} className="w-[42%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[17%]"><Link to="/services" className="group block rounded-xl border border-slate-700/50 bg-slate-900 p-4 text-center transition-all hover:border-green-500/40 hover:shadow-lg hover:shadow-green-900/20"><div className="mb-3 text-3xl">{s.icon}</div><p className="mb-1 text-xs font-semibold leading-tight text-white">{s.title}</p><p className="text-xs leading-tight text-slate-500">{s.desc}</p><p className="mt-2 text-xs text-green-400 opacity-0 transition-opacity group-hover:opacity-100">Learn More →</p></Link></motion.div>)}</div><div className="mt-8 text-center"><Button asChild className="bg-gradient-to-r from-green-600 to-blue-600 px-8"><Link to="/services">View All Services <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div></section>

    <section id="courses" className="bg-slate-900 px-5 py-16"><div className="mx-auto max-w-7xl"><SectionTitle badge="Courses Offered" title="Featured" accent="Courses" description="Professional training with recognized certificates. Start your digital career today." />
      <div className="relative mb-8 overflow-hidden rounded-2xl"><img src="https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80" alt="Computer lab" className="h-48 w-full object-cover" /><div className="absolute inset-0 flex items-center bg-gradient-to-r from-slate-900/95 to-transparent px-8"><div><p className="mb-1 text-xl font-bold text-white">September 2026 Intake Closed</p><p className="mb-3 text-sm text-amber-400">Next enrollment: January 2027 Intake — opens 21 December 2026</p><Button asChild className="bg-green-600 hover:bg-green-500"><Link to="/enrollment">Apply Now</Link></Button></div></div></div>
      <div className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">{courseCards.map((course, i) => <motion.div key={course.id || course.title} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * .04 }} className="w-[80%] shrink-0 snap-start sm:w-[55%] md:w-[40%] lg:w-[29%]"><Link to="/courses" className="group flex items-center justify-between gap-3 rounded-xl border border-slate-700/50 bg-slate-800/60 p-4 transition-all hover:border-green-500/40"><div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-green-500/20 to-blue-500/20"><BookOpen className="h-5 w-5 text-green-400" /></div><div className="min-w-0"><p className="text-sm font-semibold text-white">{course.title}</p><div className="mt-0.5 flex items-center gap-2"><span className="flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3 w-3" />{course.duration || '3 Months'}</span><span className="flex items-center gap-0.5 text-xs text-green-400"><Award className="h-3 w-3" />Certificate</span></div></div></div><div className="shrink-0 text-right"><p className="text-sm font-bold text-green-400">{course.price ? `KES ${Number(course.price).toLocaleString('en-KE')}` : 'Fee to confirm'}</p><span className="mt-1 inline-block rounded bg-gradient-to-r from-green-600 to-blue-600 px-3 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">Enroll</span></div></Link></motion.div>)}</div>
      <div className="mt-6 text-center"><Button asChild variant="outline" className="border-green-500/40 px-8 text-green-400 hover:bg-green-500/10"><Link to="/courses">View All Courses <ChevronRight className="ml-1 h-4 w-4" /></Link></Button></div>
    </div></section>

    <section className="bg-slate-900 px-5 py-12"><div className="mx-auto max-w-7xl"><SectionTitle badge="Campus Life" title="Training in" accent="Action" description="Modern digital labs — people reading, learning and being trained hands-on." tone="purple" /><div className="grid gap-4 sm:grid-cols-3">{[{url:'https://images.unsplash.com/photo-1531482615713-2afd6a9c325f?auto=format&fit=crop&w=900&q=80',caption:'Instructor-led training'},{url:'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80',caption:'Collaborative digital labs'},{url:'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',caption:'Reading & research sessions'}].map((img,i)=><motion.div key={img.url} initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.08}} className="group relative overflow-hidden rounded-2xl border border-white/10"><img src={img.url} alt={img.caption} className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:h-48"/><div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"/><p className="absolute bottom-3 left-3 text-xs font-semibold text-white">{img.caption}</p></motion.div>)}</div></div></section>

    <section className="relative overflow-hidden bg-slate-950 px-5 py-16"><div className="pointer-events-none absolute left-0 top-0 h-96 w-96 rounded-full bg-blue-500/5 blur-3xl"/><div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-2"><div><SectionBadge tone="purple">Why Choose Us</SectionBadge><h2 className="mb-6 mt-4 font-[Abril_Fatface] text-3xl text-white sm:text-4xl">Why Choose <span className="bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">Navstar?</span></h2><div className="grid gap-2.5">{WHY_US.map((item,i)=><motion.div key={item} initial={{opacity:0,x:-10}} whileInView={{opacity:1,x:0}} viewport={{once:true}} transition={{delay:i*.04}} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5"><CheckCircle2 className="h-4 w-4 shrink-0 text-green-400"/><span className="text-sm text-slate-300">{item}</span></motion.div>)}</div></div><div className="relative"><img src="https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?w=1000&q=85" alt="Students learning together" className="h-80 w-full rounded-2xl object-cover shadow-2xl"/><div className="absolute -bottom-4 -left-4 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"><p className="text-2xl font-extrabold text-green-400">Practical</p><p className="text-xs text-slate-300">Skills for real work</p></div><div className="absolute -right-3 -top-4 rounded-2xl bg-gradient-to-br from-green-500 to-blue-600 p-4 shadow-xl"><p className="text-2xl font-extrabold text-white">Navstar</p><p className="text-xs text-white/80">Home of Technocrats</p></div></div></div></section>

    <section className="bg-slate-900 px-5 py-16"><div className="mx-auto max-w-7xl"><SectionTitle badge="Testimonials" title="What Our" accent="Students Say" tone="red"/><div className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">{TESTIMONIALS.map((t,i)=><motion.div key={t.name} initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.08}} className="relative w-[80%] shrink-0 snap-start rounded-2xl border border-slate-700/50 bg-slate-800/60 p-5 sm:w-[55%] md:w-[40%] lg:w-[29%]"><Quote className="absolute right-4 top-4 h-8 w-8 text-green-500/10"/><div className="mb-3 flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-blue-600 font-bold text-white">{t.avatar}</div><div><p className="text-sm font-semibold text-white">{t.name}</p><p className="text-xs text-slate-500">{t.role}</p></div><div className="ml-auto text-xs text-yellow-400">★★★★★</div></div><p className="text-sm italic leading-relaxed text-slate-400">"{t.text}"</p></motion.div>)}</div></div></section>

    <section id="gallery" className="relative overflow-hidden bg-slate-950 py-16"><div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-blue-950/40 via-transparent to-emerald-950/40"/><div className="relative z-10 mb-10 px-5 text-center"><SectionBadge tone="amber"><ImageIcon className="mr-1.5 h-3 w-3"/>Our Gallery</SectionBadge><h2 className="mt-3 font-[Abril_Fatface] text-3xl text-white sm:text-4xl">Scenes from <span className="bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text text-transparent">Navstar</span></h2><p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">Real moments from our campus, training and events — tap a scene to view it, or jump straight to what interests you.</p></div><div className="no-scrollbar relative flex snap-x gap-5 overflow-x-auto px-5 pb-3">{galleryPhotos.map((p,i)=>{const url=p.photo_url||p.url||'';return <div key={p.id||i} className="w-64 shrink-0 snap-start overflow-hidden rounded-2xl border border-blue-500/20 bg-slate-900 shadow-lg"><div className="h-1 bg-gradient-to-r from-blue-600 via-emerald-500 to-amber-400"/><img src={url} alt={p.title||p.altText||'Navstar gallery'} className="h-40 w-full object-cover"/><div className="p-4"><span className="mb-2 inline-block rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-1 text-[10px] text-amber-300">{p.category||'Campus'}</span><p className="line-clamp-1 text-sm font-semibold text-white">{p.title||p.altText||'Navstar moment'}</p><p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description||'A moment from Navstar Digital Hub.'}</p></div></div>})}{!galleryPhotos.length&&<div className="w-full rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">Gallery photos will appear here when published.</div>}</div><div className="relative z-10 mt-8 text-center"><Button asChild variant="outline" className="border-amber-400/40 text-amber-300 hover:bg-amber-500/10"><Link to="/gallery">View Full Gallery <ImageIcon className="ml-2 h-4 w-4"/></Link></Button></div></section>

    <section id="booking" className="bg-slate-900 px-5 py-16"><div className="mx-auto max-w-3xl">{bookingSent ? <div className="text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20"><CheckCircle2 className="h-8 w-8 text-green-400"/></div><h3 className="mb-2 text-xl font-bold text-white">Booking Request Prepared</h3><p className="mb-4 text-sm text-slate-400">WhatsApp has been opened with your request details. Send the message to complete your booking request.</p><Button variant="outline" onClick={()=>{setBookingSent(false);setBooking({name:'',phone:'',email:'',service:'',date:'',message:''})}}>Book Another</Button></div> : <><SectionTitle badge="Online Booking" title="Book a" accent="Service" description="Request training, cyber services, or printing — we'll confirm within 24hrs." tone="cyan"/><form onSubmit={submitBooking} className="space-y-4 rounded-2xl border border-slate-700/50 bg-slate-800/40 p-6"><div className="grid gap-4 sm:grid-cols-2"><label className="text-xs text-slate-400">Full Name *<input required value={booking.name} onChange={e=>setBooking({...booking,name:e.target.value})} placeholder="Your full name" className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"/></label><label className="text-xs text-slate-400">Phone *<input required value={booking.phone} onChange={e=>setBooking({...booking,phone:e.target.value})} placeholder="07XX XXX XXX" className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"/></label></div><label className="block text-xs text-slate-400">Email<input type="email" value={booking.email} onChange={e=>setBooking({...booking,email:e.target.value})} placeholder="your@email.com" className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"/></label><div className="grid gap-4 sm:grid-cols-2"><label className="text-xs text-slate-400">Service Needed *<select required value={booking.service} onChange={e=>setBooking({...booking,service:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"><option value="">Select service</option>{QUICK_SERVICES.map(s=><option key={s.title} value={s.title}>{s.title}</option>)}</select></label><label className="text-xs text-slate-400">Preferred Date<input type="date" value={booking.date} onChange={e=>setBooking({...booking,date:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"/></label></div><label className="block text-xs text-slate-400">Message / Details<textarea value={booking.message} onChange={e=>setBooking({...booking,message:e.target.value})} placeholder="Tell us more about what you need..." className="mt-1.5 h-24 w-full resize-none rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-green-500"/></label><Button type="submit" disabled={bookingBusy} className="w-full bg-gradient-to-r from-green-600 to-blue-600 py-6 text-base font-semibold">Submit Booking Request</Button></form></>}</div></section>

    <section className="border-y border-slate-800 bg-slate-950 px-5 py-10"><div className="mx-auto max-w-7xl"><div className="mb-5 flex items-center gap-3"><SectionBadge tone="amber">Announcements</SectionBadge><h3 className="font-[DM_Serif_Display] text-lg font-bold text-white">Latest News & Updates</h3></div><div className="grid gap-3 md:grid-cols-2">{(news.length || events.length) ? [...news.map(n=>({...n, kind:'News'})), ...events.map(n=>({...n, kind:'Event'}))].slice(0,4).map((n,i)=><motion.article key={n.slug||i} initial={{opacity:0,y:15}} whileInView={{opacity:1,y:0}} viewport={{once:true}} className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4"><div className="flex items-start gap-3"><span className="text-2xl">📢</span><div><p className="text-sm font-semibold text-white">{n.title}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">{n.kind}</p><p className="mt-1 text-xs leading-relaxed text-slate-400">{n.summary||n.description||n.body||''}</p></div></div></motion.article>) : <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500 md:col-span-2">New announcements will appear here when published.</div>}</div></div></section>

    <section className="border-y border-emerald-500/20 bg-gradient-to-r from-[#071b37] via-[#0c2949] to-[#063c3b] px-5 py-12"><div className="mx-auto grid max-w-7xl items-center gap-6 md:grid-cols-[1.3fr_auto]"><div><SectionBadge tone="amber">Community participation</SectionBadge><h2 className="mt-3 font-[DM_Serif_Display] text-3xl font-bold text-white">Your Voice. Your Events. <span className="text-emerald-300">Your Community.</span></h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Discover upcoming events, organise ticketed experiences and create community polls for people to participate in.</p></div><div className="flex flex-wrap gap-3"><Button asChild className="bg-amber-300 font-bold text-blue-950 hover:bg-amber-200"><Link to="/events">Explore Events <ArrowRight className="ml-2 h-4 w-4"/></Link></Button><Button asChild variant="outline" className="border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/10"><Link to="/polls">Visit & Create Polls <Vote className="ml-2 h-4 w-4"/></Link></Button></div></div></section>

    <section id="portal-gateways" className="border-y border-amber-300/20 bg-gradient-to-br from-[#06152d] via-[#0a2547] to-[#063a3a] px-5 py-16"><div className="mx-auto max-w-7xl"><div className="mx-auto mb-9 max-w-3xl text-center"><SectionBadge tone="amber">Secure access</SectionBadge><h2 className="mt-3 font-[DM_Serif_Display] text-3xl font-bold text-white sm:text-4xl">Navstar Digital Hub <span className="text-emerald-300">Portals</span></h2><p className="mt-3 text-sm leading-7 text-slate-300">Go directly to the official gateway for your role. Each portal uses secure, role-based sign-in.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[{name:'Admin Portal',detail:'Administration, system management and oversight.',href:'https://admin.navstardigitalhub.co.ke/',accent:'from-blue-600 to-indigo-600'},{name:'Student Portal',detail:'Student account, learning, fees and academic records.',href:'https://student.navstardigitalhub.co.ke/',accent:'from-emerald-600 to-teal-600'},{name:'Tutor Portal',detail:'Teaching workspace, classes, attendance and learning resources.',href:'https://tutor.navstardigitalhub.co.ke/',accent:'from-cyan-600 to-blue-600'},{name:'Finance Portal',detail:'Authorised finance operations and payment records.',href:'/login?role=finance',accent:'from-amber-600 to-orange-600'},{name:'Admissions Portal',detail:'Applicant review and admissions processing.',href:'/login?role=admissions',accent:'from-violet-600 to-fuchsia-600'},{name:'Principal Portal',detail:'Institutional oversight, approvals and reports.',href:'/login?role=principal',accent:'from-slate-600 to-slate-800'}].map(item=><a key={item.name} href={item.href} className="group flex min-h-36 items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[.06] p-5 transition hover:-translate-y-1 hover:border-amber-300/50 hover:bg-white/10"><div><h3 className="text-lg font-extrabold text-white">{item.name}</h3><p className="mt-2 text-xs leading-6 text-slate-300">{item.detail}</p><span className="mt-3 inline-flex items-center text-xs font-bold text-amber-300">Open secure gateway <ArrowRight className="ml-2 h-3.5 w-3.5"/></span></div><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-lg`}><ShieldCheck className="h-5 w-5"/></span></a>)}</div><div className="mt-7 text-center"><Link to="/portals" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">View all portal information <ArrowRight className="h-4 w-4"/></Link></div></div></section>

    <section className="bg-slate-900 px-5 py-14"><div className="mx-auto max-w-7xl text-center"><SectionTitle badge="Trusted Platforms" title="Platforms We Help You" accent="Access" description="Scroll sideways — tap any platform to visit their official website" tone="cyan"/><div className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2">{PLATFORMS.map((p,i)=><motion.a key={p.name} href={p.url} target="_blank" rel="noreferrer" initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.05}} className="group flex w-[40%] shrink-0 snap-start flex-col items-center gap-2 rounded-xl border border-slate-700/40 bg-slate-800/50 p-4 transition-all hover:border-green-500/40 hover:bg-slate-800 sm:w-[26%] md:w-[19%] lg:w-[14%]"><div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-700/50 bg-slate-900/60"><Globe className="h-5 w-5 text-green-400"/></div><p className="text-xs font-bold text-white">{p.name}</p><p className="text-[10px] leading-tight text-slate-500">{p.desc}</p><span className="flex items-center gap-1 text-[10px] text-green-400 opacity-0 transition-opacity group-hover:opacity-100">Visit <ArrowRight className="h-2.5 w-2.5"/></span></motion.a>)}</div></div></section>

    <section className="bg-slate-950 px-5 py-16"><div className="mx-auto max-w-4xl"><SectionTitle badge="FAQ" title="Frequently Asked" accent="Questions" tone="blue"/><div className="space-y-3">{FAQS.map((faq,i)=><motion.div key={faq.q} initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} className="overflow-hidden rounded-xl"><button onClick={()=>setFaqOpen(faqOpen===i?null:i)} className="flex w-full items-center justify-between rounded-xl border border-slate-700/50 bg-slate-900 p-4 text-left transition-all hover:border-green-500/30"><span className="pr-4 text-sm font-medium text-white">{faq.q}</span>{faqOpen===i?<Minus className="h-4 w-4 shrink-0 text-green-400"/>:<Plus className="h-4 w-4 shrink-0 text-slate-400"/>}</button><AnimatePresence>{faqOpen===i&&<motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}} className="overflow-hidden"><div className="rounded-b-xl border-x border-b border-slate-700/50 bg-slate-800/40 px-4 py-3"><p className="text-sm leading-relaxed text-slate-400">{faq.a}</p></div></motion.div>}</AnimatePresence></motion.div>)}</div></div></section>

    <section id="contact" className="bg-slate-900 px-5 py-16"><div className="mx-auto max-w-7xl"><SectionTitle badge="Contact Us" title="Get In" accent="Touch" description="We're always here to help. Reach us through any channel below."/><div className="grid gap-8 md:grid-cols-2"><div className="space-y-4">{[{icon:Phone,label:'Call / WhatsApp',value:'+254 797 688576',href:'tel:+254797688576',color:'text-green-400',bg:'bg-green-500/20'},{icon:MessageCircle,label:'WhatsApp Chat',value:'Chat with us instantly',href:'https://wa.me/254797688576',color:'text-green-400',bg:'bg-green-500/20'},{icon:Mail,label:'Email',value:'navstardigitalhub@gmail.com',href:'mailto:navstardigitalhub@gmail.com',color:'text-blue-400',bg:'bg-blue-500/20'},{icon:MapPin,label:'Postal Address',value:'P.O. BOX 546-50200 BUNGOMA (K)',href:null,color:'text-purple-400',bg:'bg-purple-500/20'},{icon:Clock,label:'Working Hours',value:'Contact us for current hours',href:null,color:'text-orange-400',bg:'bg-orange-500/20'}].map(c=><div key={c.label} className="flex items-center gap-4 rounded-xl border border-slate-700/50 bg-slate-800/40 p-4"><div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${c.bg}`}><c.icon className={`h-5 w-5 ${c.color}`}/></div><div><p className="text-xs text-slate-400">{c.label}</p><p className="text-sm font-medium text-white">{c.value}</p></div></div>)}</div><div className="overflow-hidden rounded-2xl border border-slate-700/50 bg-slate-800"><iframe title="Navstar Digital Hub area map" src="https://www.google.com/maps?q=Nambale,Bungoma,Kenya&output=embed" width="100%" height="100%" loading="lazy" className="min-h-[256px] opacity-80 transition-opacity hover:opacity-100"/></div></div></div></section>

    <section id="ict" className="border-t border-slate-800 bg-slate-950 px-5 py-16"><div className="mx-auto max-w-4xl"><SectionTitle badge="ICT Services" title="Our" accent="ICT Services" description="Request any of our four professional ICT services directly — pick a service below to get started with live pricing." tone="cyan"/><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{icon:ShieldCheck,title:'Emergency Certificate',desc:'Same-day computer certificates & urgent document processing',tab:'certificate',color:'text-red-400'},{icon:Globe,title:'Web & Design Services',desc:'Websites, domains, hosting, logos & online shops',tab:'web',color:'text-blue-400'},{icon:GraduationCap,title:'LMS Hire',desc:'Learning management systems for schools & colleges',tab:'lms',color:'text-purple-400'},{icon:Users,title:'ICT Training & Benchmarking',desc:'Team training programs & benchmarking visits',tab:'training',color:'text-green-400'}].map((s,i)=><motion.div key={s.title} initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.06}}><Link to={`/ICTServices?tab=${s.tab}`} className="group block h-full rounded-2xl border border-slate-700 bg-gradient-to-br from-slate-800 to-slate-900 p-5 text-center transition-all hover:border-cyan-500/40"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/10"><s.icon className={`h-6 w-6 ${s.color}`}/></div><p className="mb-1 text-sm font-semibold leading-tight text-white">{s.title}</p><p className="mb-3 text-xs leading-relaxed text-slate-400">{s.desc}</p><span className="text-xs font-medium text-cyan-400">Request in Portal <ArrowRight className="inline h-3.5 w-3.5"/></span></Link></motion.div>)}</div><div className="mt-8 text-center"><Button asChild className="bg-gradient-to-r from-cyan-600 to-blue-600 px-8"><Link to="/ICTServices"><Wrench className="mr-2 h-4 w-4"/>Open ICT Services</Link></Button></div></div></section>
  </main>;
}
