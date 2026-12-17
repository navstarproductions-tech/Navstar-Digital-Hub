import { useState } from 'react';
import { Landmark, Newspaper, MessageSquare, Info, ArrowUpRight, BookOpen, Users, Cpu, GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AboutPage } from '@/pages/AboutPage';
import { ForumPage } from '@/pages/ForumPage';
import { PublicContentPage } from '@/pages/PublicContentPage';

type CampusTab = 'story' | 'news' | 'forum' | 'about';
const tabs: { key: CampusTab; label: string; icon: typeof Landmark }[] = [
  { key: 'story', label: 'Our Story', icon: Landmark },
  { key: 'news', label: 'News & Buzz', icon: Newspaper },
  { key: 'forum', label: 'Community Forum', icon: MessageSquare },
  { key: 'about', label: 'About Us', icon: Info },
];
function StoryTab() {
  const highlights = [
    { icon: BookOpen, title: 'Learning', text: 'Building confidence through practical digital learning.' },
    { icon: Users, title: 'Community', text: 'Creating a welcoming space to connect and collaborate.' },
    { icon: Cpu, title: 'Technology', text: 'Exploring useful tools, systems and emerging solutions.' },
    { icon: GraduationCap, title: 'Growth', text: 'Supporting learners as they develop skills and opportunities.' },
  ];
  return <main className="min-h-[75vh] bg-slate-950 text-white">
    <section className="relative isolate overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#06142b] via-[#0b3154] to-[#063d3b] px-5 py-16 sm:px-8 sm:py-24">
      <div className="pointer-events-none absolute -left-20 -top-24 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl"/>
      <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl"/>
      <div className="relative mx-auto max-w-6xl">
        <p className="text-xs font-black uppercase tracking-[.28em] text-amber-300">NAVSTAR DIGITAL HUB · HOME OF TECHNOCRATS</p>
        <h1 className="mt-4 max-w-3xl font-[Abril_Fatface] text-4xl leading-tight sm:text-6xl">Our Story, Our Journey</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">A growing community built around learning, digital skills, innovation and practical technology. Explore the milestones that continue to shape Navstar Digital Hub.</p>
        <Link to="/gallery" className="mt-8 inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-3 text-sm font-extrabold text-blue-950 transition hover:bg-amber-200">Explore our moments <ArrowUpRight className="h-4 w-4"/></Link>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-4 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
      {highlights.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 to-[#0b2541] p-5 shadow-xl"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><Icon className="h-5 w-5"/></span><h2 className="mt-4 text-base font-extrabold text-white">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{text}</p></article>)}
    </section>
  </main>;
}
export function CampusLifePage() {
  const [tab, setTab] = useState<CampusTab>('story');
  return <div className="min-h-screen bg-slate-950">
    <div className="sticky top-16 z-40 border-b border-white/10 bg-[#07162b]/95 px-4 py-3 shadow-lg backdrop-blur-xl sm:px-6">
      <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto">
        {tabs.map(({key,label,icon:Icon})=><button key={key} type="button" onClick={()=>setTab(key)} aria-pressed={tab===key} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${tab===key?'border-emerald-300/40 bg-gradient-to-r from-cyan-600 to-emerald-600 text-white shadow-lg shadow-emerald-950/30':'border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white'}`}><Icon className="h-4 w-4"/>{label}</button>)}
      </div>
    </div>
    {tab==='story'&&<StoryTab/>}
    {tab==='news'&&<PublicContentPage type="news"/>}
    {tab==='forum'&&<ForumPage/>}
    {tab==='about'&&<AboutPage/>}
  </div>;
}
