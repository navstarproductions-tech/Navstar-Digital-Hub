import { useEffect,useMemo,useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays,MapPin,Search,Ticket,ArrowRight,CalendarClock,Sparkles,ShieldCheck,RefreshCw } from 'lucide-react';

type EventPost={slug:string;title:string;summary:string;body:string;venue?:string;startsAt?:string|null;endsAt?:string|null;publishedAt?:string|null;ticketTypesCount?:number};
type Filter='all'|'upcoming'|'past'|'ticketed';

const dateValue=(value?:string|null)=>value?new Date(value).getTime():0;
const dateLabel=(value?:string|null)=>value?new Date(value).toLocaleString('en-KE',{weekday:'short',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Africa/Nairobi'}):'Date to be announced';

export function EventsPage(){
 const [events,setEvents]=useState<EventPost[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<Filter>('upcoming');
 const [place,setPlace]=useState('');
 const [refreshKey,setRefreshKey]=useState(0);

 useEffect(()=>{let active=true;setLoading(true);setError('');
  fetch('/api/public-content?type=event',{cache:'no-store'})
   .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Events could not be loaded.');if(active)setEvents(Array.isArray(data.posts)?data.posts:[]);})
   .catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'Events could not be loaded.');})
   .finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[refreshKey]);

 const now=Date.now();
 const upcomingCount=events.filter(e=>!e.startsAt||dateValue(e.startsAt)>=now).length;
 const ticketedCount=events.filter(e=>Number(e.ticketTypesCount)>0).length;
 const filtered=useMemo(()=>events.filter(event=>{
  const haystack=[event.title,event.summary,event.body,event.venue].join(' ').toLowerCase();
  if(query.trim()&&!haystack.includes(query.trim().toLowerCase()))return false;
  if(place.trim()&&!String(event.venue||'').toLowerCase().includes(place.trim().toLowerCase()))return false;
  const isPast=!!event.startsAt&&dateValue(event.startsAt)<Date.now();
  if(filter==='upcoming'&&isPast)return false;
  if(filter==='past'&&!isPast)return false;
  if(filter==='ticketed'&&Number(event.ticketTypesCount||0)<1)return false;
  return true;
 }).sort((a,b)=>dateValue(a.startsAt)-dateValue(b.startsAt)),[events,query,place,filter]);

 return <main className="min-h-screen bg-[#f4f7fb] text-slate-900">
  <section className="relative overflow-hidden border-b-4 border-[#e9b83e] bg-gradient-to-br from-[#06152d] via-[#0b2d56] to-[#075e58] text-white">
   <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full border-[40px] border-white/5"/>
   <div className="pointer-events-none absolute -bottom-44 -left-20 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl"/>
   <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
    <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[.22em] text-[#f5ca61]"><Sparkles className="h-4 w-4"/> Navstar Digital Hub · Experiences</div>
    <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight sm:text-5xl">Events &amp; Ticketing</h1>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">Discover workshops, conferences, training sessions and community experiences. Explore event information and reserve your place through secure ticket checkout.</p>
    <div className="mt-7 flex flex-wrap gap-3">
     <a href="#upcoming-events" className="inline-flex items-center gap-2 rounded-xl bg-[#f5c242] px-5 py-3 text-sm font-extrabold text-[#071a35] shadow-lg transition hover:-translate-y-0.5 hover:bg-amber-300">Explore events <ArrowRight className="h-4 w-4"/></a>
     <Link to="/admin" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"><ShieldCheck className="h-4 w-4"/> Event administration</Link>
    </div>
    <div className="mt-9 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
     <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><p className="text-2xl font-black">{events.length}</p><p className="mt-1 text-xs text-blue-100">Published events</p></div>
     <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><p className="text-2xl font-black">{upcomingCount}</p><p className="mt-1 text-xs text-blue-100">Upcoming</p></div>
     <div className="col-span-2 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur sm:col-span-1"><p className="text-2xl font-black">{ticketedCount}</p><p className="mt-1 text-xs text-blue-100">With ticket sales</p></div>
    </div>
   </div>
  </section>

  <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
   <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
    <div id="upcoming-events" className="min-w-0 scroll-mt-24">
     <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-black uppercase tracking-[.18em] text-emerald-700">Find your next experience</p><h2 className="mt-1 text-2xl font-black text-[#081a33] sm:text-3xl">Discover events</h2><p className="mt-1 text-sm text-slate-600">Search by event name or venue, then choose the event that interests you.</p></div>
      <button type="button" onClick={()=>setRefreshKey(v=>v+1)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><RefreshCw className="h-3.5 w-3.5"/> Refresh events</button>
     </div>
     <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
       <label className="relative block"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search events, topics or organisers…" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
       <label className="relative block"><MapPin className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input value={place} onChange={e=>setPlace(e.target.value)} placeholder="Filter by venue" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{([{id:'upcoming',label:'Upcoming'},{id:'all',label:'All events'},{id:'ticketed',label:'Ticketed events'},{id:'past',label:'Past events'}] as {id:Filter;label:string}[]).map(item=><button key={item.id} type="button" onClick={()=>setFilter(item.id)} className={'rounded-full px-4 py-2 text-xs font-bold transition '+(filter===item.id?'bg-[#09264a] text-white shadow':'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{item.label}</button>)}</div>
     </div>
     {error&&<div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
     {loading?<div className="mt-5 grid gap-4 sm:grid-cols-2"><div className="h-64 animate-pulse rounded-2xl bg-slate-200"/><div className="h-64 animate-pulse rounded-2xl bg-slate-200"/></div>:
      filtered.length?<div className="mt-5 grid gap-4 sm:grid-cols-2">
       {filtered.map(event=><article key={event.slug} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl">
        <div className="relative flex h-36 items-end overflow-hidden bg-gradient-to-br from-[#071a35] via-[#16477e] to-[#087b70] p-5 text-white">
         <div className="absolute -right-5 -top-12 h-40 w-40 rounded-full border-[18px] border-white/10"/><div className="absolute right-16 top-10 h-16 w-16 rounded-full bg-[#f5c242]/20 blur-xl"/>
         <div className="relative"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider"><CalendarDays className="h-3 w-3"/> Navstar event</span><h3 className="mt-2 line-clamp-2 text-xl font-black leading-tight">{event.title}</h3></div>
        </div>
        <div className="p-5">
         <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-slate-500"><span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5 text-emerald-700"/>{dateLabel(event.startsAt)}</span>{event.venue&&<span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-emerald-700"/>{event.venue}</span>}</div>
         {event.summary&&<p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{event.summary}</p>}
         {event.body&&<details className="mt-3 rounded-xl bg-slate-50 p-3"><summary className="cursor-pointer text-xs font-bold text-blue-800">Read event details</summary><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.body}</p></details>}
         <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          {Number(event.ticketTypesCount||0)>0?<span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700"><Ticket className="h-4 w-4"/>Tickets available</span>:<span className="text-xs font-semibold text-slate-400">Ticket sales not open</span>}
          {Number(event.ticketTypesCount||0)>0?<Link to={'/event-tickets/'+encodeURIComponent(event.slug)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-600">Get tickets <ArrowRight className="h-3.5 w-3.5"/></Link>:<span className="text-xs text-slate-400">Check back for ticket updates</span>}
         </div>
        </div>
       </article>)}
      </div>:<div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><CalendarDays className="mx-auto h-10 w-10 text-slate-300"/><h3 className="mt-3 text-lg font-black text-slate-800">No events found</h3><p className="mt-1 text-sm text-slate-500">{events.length?'Try a different search or filter.':'New published events will appear here as soon as they are added.'}</p><button type="button" onClick={()=>{setQuery('');setPlace('');setFilter('all')}} className="mt-4 rounded-lg bg-[#09264a] px-4 py-2 text-xs font-bold text-white">Clear filters</button></div>}
    </div>
    <aside className="space-y-4">
     <section className="rounded-2xl bg-[#081a33] p-5 text-white shadow-lg"><p className="text-xs font-black uppercase tracking-[.16em] text-[#f5c242]">Your ticket journey</p><h3 className="mt-2 text-lg font-black">Simple, secure booking</h3><ol className="mt-4 space-y-3 text-sm text-blue-100"><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-[#f5c242]">1</span>Choose a published event.</li><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-[#f5c242]">2</span>Select the ticket category and quantity.</li><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-[#f5c242]">3</span>Enter your details and pay using M-Pesa.</li><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-[#f5c242]">4</span>Keep your unique ticket code after payment confirmation.</li></ol></section>
     <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-emerald-700"><ShieldCheck className="h-5 w-5"/><h3 className="font-black text-slate-900">Secure ticketing</h3></div><p className="mt-2 text-sm leading-6 text-slate-600">Ticket orders are checked against payment confirmation. A ticket is only issued after the payment is confirmed.</p><p className="mt-3 text-xs text-slate-500">Need help? Contact Navstar Digital Hub using the contact details in the site footer.</p></section>
    </aside>
   </div>
  </section>
 </main>;
}
