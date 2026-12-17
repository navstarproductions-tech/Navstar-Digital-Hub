import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search, ShoppingBag, ShoppingCart, Trash2, Plus, Minus, Sparkles, Camera, Printer, FileText, MonitorCog } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatEATDateTime } from '@/lib/datetime';

type Service = { id: string; reference?: string; name: string; category: string; price: string; priceAmount?: number | null };
type CartLine = { service: Service; quantity: number; instructions: string };
type Receipt = { reference: string; code: string; amount: number; phone: string; date?: string };

function downloadReceiptPdf(receipt: Receipt) {
  const safe = (value: string) => value.replace(/[\x00-\x1F\x7F-\uFFFF]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines: [string, number][] = [['NAVSTAR DIGITAL HUB',18],['HOME OF TECHNOCRATS',11],['M-PESA PAYMENT RECEIPT',14],['Order: '+receipt.reference,11],['M-Pesa code: '+receipt.code,11],['Amount paid: KES '+receipt.amount.toLocaleString('en-KE'),11],['Phone: '+receipt.phone,11],['Date received: '+(receipt.date ? formatEATDateTime(receipt.date) : 'As confirmed by Safaricom'),11],['Thank you for choosing Navstar Digital Hub.',11],['+254 797 688 576 | navstardigitalhub@gmail.com',9]];
  let commands=''; let y=780;
  for (const [line,size] of lines) { commands += 'BT /F1 '+size+' Tf 50 '+y+' Td ('+safe(line)+') Tj ET\n'; y -= size===18?38:27; }
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+new TextEncoder().encode(commands).length+' >>\nstream\n'+commands+'endstream'];
  let pdf='%PDF-1.4\n'; const offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(new TextEncoder().encode(pdf).length);pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
  const xref=new TextEncoder().encode(pdf).length; pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  for(const offset of offsets.slice(1))pdf+=String(offset).padStart(10,'0')+' 00000 n \n';
  pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'})); const a=document.createElement('a');a.href=url;a.download='Navstar-Receipt-'+receipt.reference+'.pdf';a.click();URL.revokeObjectURL(url);
}

const specialized = ['IT Consulting','Data Recovery','Network Setup','Marketing','Photography'];
const money = (amount?: number | null, label?: string) => amount && amount > 0 ? 'KES '+amount.toLocaleString('en-KE') : label || 'Request a quotation';

export function ServicesPage() {
  const [searchParams]=useSearchParams();
  const [services,setServices]=useState<Service[]>([]);
  const [loadingServices,setLoadingServices]=useState(true);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState(()=>searchParams.get('category')||'All Services');
  const [cart,setCart]=useState<CartLine[]>(()=>{try{return JSON.parse(localStorage.getItem('navstar-service-cart')||'[]') as CartLine[];}catch{return [];}});
  const [customerAccountId,setCustomerAccountId]=useState('');
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [phone,setPhone]=useState('');
  const [customerNotes,setCustomerNotes]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [receipt,setReceipt]=useState<Receipt|null>(null);
  const [orderRef,setOrderRef]=useState('');

  useEffect(()=>{let active=true;fetch('/api/services').then(async r=>r.ok?r.json() as Promise<{services?:Service[]}>:null).then(data=>{if(active)setServices(data?.services||[]);}).catch(()=>{if(active)setMessage('Service catalogue could not be loaded. Please refresh or contact Navstar.');}).finally(()=>{if(active)setLoadingServices(false);});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;if(loadingServices)return;const restore=async()=>{try{const session=await fetch('/api/customer/me');if(!session.ok)return;const account=await session.json() as {customer?:{id:string}};if(!account.customer)return;const saved=await fetch('/api/customer/cart');if(!saved.ok)return;const data=await saved.json() as {items?:{itemType:string;itemId:string;quantity:number;instructions?:string}[]};if(!active)return;setCustomerAccountId(account.customer.id);const restored=(data.items||[]).filter(item=>item.itemType==='service').flatMap(item=>{const service=services.find(entry=>entry.id===item.itemId);return service?[{service,quantity:item.quantity,instructions:item.instructions||''}]:[];});if(restored.length)setCart(restored);}catch{/* Keep the local basket available if account sync is offline. */}};void restore();return()=>{active=false};},[loadingServices,services]);
  useEffect(()=>{if(!customerAccountId)return;const sync=async()=>{try{await fetch('/api/customer/cart',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'clear'})});for(const line of cart){await fetch('/api/customer/cart',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'update',itemType:'service',itemId:line.service.id,quantity:line.quantity,instructions:line.instructions})});}}catch{/* Local cart remains available during network interruptions. */}};void sync();},[cart,customerAccountId]);
  const categories=useMemo(()=>['All Services',...Array.from(new Set(services.map(s=>s.category))).sort()], [services]);
  const visible=useMemo(()=>services.filter(s=>(category==='All Services'||s.category===category)&&[s.name,s.category,s.reference].some(v=>(v||'').toLowerCase().includes(query.toLowerCase()))),[services,category,query]);
  const total=cart.reduce((sum,line)=>sum+(Number(line.service.priceAmount)||0)*line.quantity,0);
  const count=cart.reduce((sum,line)=>sum+line.quantity,0);
  useEffect(()=>{try{localStorage.setItem('navstar-service-cart',JSON.stringify(cart));}catch{/* Browser storage may be unavailable. */}},[cart]);
  const add=(service:Service)=>{setCart(current=>{const found=current.find(x=>x.service.id===service.id);return found?current.map(x=>x.service.id===service.id?{...x,quantity:x.quantity+1}:x):[...current,{service,quantity:1,instructions:''}];});setMessage('');};
  const update=(id:string,patch:Partial<CartLine>)=>setCart(current=>current.map(line=>line.service.id===id?{...line,...patch}:line));
  const remove=(id:string)=>setCart(current=>current.filter(line=>line.service.id!==id));

  const checkout=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(!cart.length){setMessage('Add at least one service to your cart.');return;}
    const fractionalItem=cart.find(x=>x.service.reference==='NADH-013');
    if(fractionalItem){setMessage('NADH-013 is listed at KES 60.5. M-Pesa STK Push accepts whole-shilling amounts, so please contact Navstar to arrange payment for this item.');return;}
    if(cart.some(x=>!Number.isSafeInteger(x.service.priceAmount)||Number(x.service.priceAmount)<1)){setMessage('Your cart contains a quotation-only service. Please contact us first so we can confirm its price.');return;}
    const normalized=phone.replace(/[\s-]/g,'');
    if(!/^(?:\+?254|0)?[17]\d{8}$/.test(normalized)){setMessage('Enter a valid Kenyan M-Pesa number.');return;}
    setBusy(true);setMessage('Registering your order…');setReceipt(null);
    try{
      const response=await fetch('/api/service-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customerName:name,phone:normalized,email,customerNotes,items:cart.map(line=>({serviceId:line.service.id,code:line.service.reference,quantity:line.quantity,instructions:line.instructions})),notes:customerNotes})});
      const order=await response.json() as {id?:string;reference?:string;amount?:number;error?:string};
      if(!response.ok||!order.id)throw new Error(order.error||'Could not register your order.');
      setOrderRef(order.reference||'');setMessage('Order '+order.reference+' registered. Sending your M-Pesa prompt…');
      const pay=await fetch('/api/payments/stk-push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'service',reference:order.id,phone:normalized})});
      const payment=await pay.json() as {id?:string;reference?:string;message?:string;error?:string};
      if(!pay.ok||!payment.id)throw new Error(payment.error||'Order registered, but the payment prompt could not start. Keep your order reference and contact us.');
      setMessage('Processing payment for '+(payment.reference||order.reference)+'. '+(payment.message||'Check your phone for the official M-Pesa prompt.'));
      for(let attempt=0;attempt<24;attempt++){
        await new Promise(resolve=>window.setTimeout(resolve,5000));
        const check=await fetch('/api/payments/stk-push?reference='+encodeURIComponent(payment.id));
        if(!check.ok)continue;
        const data=await check.json() as {payment?:{status?:string;receipt_number?:string;result_description?:string;amount?:number;callback_phone?:string;transaction_date?:string;display_reference?:string;reference?:string}};
        if(data.payment?.status==='paid'&&data.payment.receipt_number){setReceipt({reference:data.payment.display_reference||data.payment.reference||order.reference||'',code:data.payment.receipt_number,amount:data.payment.amount||order.amount||0,phone:data.payment.callback_phone||normalized,date:data.payment.transaction_date});setMessage('Payment confirmed by M-Pesa. Your order is now recorded and your receipt is ready.');setCart([]);break;}
        if(data.payment?.status==='failed'){setMessage('Payment not completed: '+(data.payment.result_description||'Safaricom did not confirm this payment.'));break;}
        if(attempt===23)setMessage('Payment is awaiting confirmation. Keep order reference '+order.reference+' and check again shortly.');
      }
    }catch(error){setMessage(error instanceof Error?error.message:'Checkout could not be completed.');}
    finally{setBusy(false);}
  };

  const specializedCards = [
    { title: 'IT Consulting', description: 'Technology guidance and practical solutions.', icon: MonitorCog, tint: 'purple' },
    { title: 'Data Recovery', description: 'Help recovering important files and data.', icon: FileText, tint: 'rose' },
    { title: 'Network Setup', description: 'Connectivity, Wi-Fi and network assistance.', icon: Sparkles, tint: 'cyan' },
    { title: 'Digital Marketing', description: 'Online visibility and digital promotion.', icon: ArrowRight, tint: 'emerald' },
  ];
  const cartCount = count;
  return <main className="min-h-screen bg-[#050b1b] pb-24 text-white">
    <section className="relative isolate overflow-hidden border-b border-white/5 bg-gradient-to-br from-[#050b1b] via-[#082344] to-[#063d4a]">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-emerald-500/10 blur-[90px]" />
      <div className="pointer-events-none absolute -right-20 top-0 h-96 w-96 rounded-full bg-blue-500/15 blur-[100px]" />
      <div className="container relative mx-auto px-4 pb-10 pt-12 sm:px-6 sm:pb-14 sm:pt-16 lg:px-8">
        <motion.div initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.55}} className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-emerald-300"><Sparkles className="h-3.5 w-3.5"/> Cyber Services · Navstar Digital Hub</span>
          <h1 className="mt-5 font-[Abril_Fatface] text-4xl leading-tight text-white sm:text-5xl lg:text-6xl">Our Services</h1>
          <p className="mx-auto mt-4 max-w-2xl font-[Albert_Sans] text-sm leading-7 text-slate-300 sm:text-base">Professional cyber services, digital solutions and everyday support — delivered with care, skill and a technocrat’s touch.</p>
          <p className="mt-4 font-[Satisfy] text-lg text-emerald-300">Your trusted digital partner</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a href="#service-catalogue" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-950/40 transition hover:-translate-y-0.5"><Search className="h-4 w-4"/> Explore services</a>
            <a href="https://wa.me/254797688576?text=Hello%20Navstar%20Digital%20Hub%2C%20I%20need%20help%20with%20a%20service." target="_blank" rel="noreferrer" className="rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">Talk to Navstar</a>
          </div>
        </motion.div>
        <div className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-2 sm:gap-4">
          {[{n:'01',t:'Browse',d:'Explore our catalogue'},{n:'02',t:'Add to cart',d:'Choose what you need'},{n:'03',t:'Place order',d:'Secure M-Pesa checkout'}].map((item,i)=><div key={item.n} className="rounded-2xl border border-white/10 bg-slate-950/35 p-3 text-center backdrop-blur sm:p-4"><span className="font-[DM_Serif_Display] text-xl text-emerald-300">{item.n}</span><p className="mt-1 text-xs font-bold text-white sm:text-sm">{item.t}</p><p className="mt-1 hidden text-[10px] text-slate-400 sm:block">{item.d}</p></div>)}
        </div>
      </div>
    </section>

    <section className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-emerald-300">Find the right solution</p><h2 className="mt-2 font-[DM_Serif_Display] text-2xl text-white sm:text-3xl">Specialized Services</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Explore our dedicated support areas or browse the complete service catalogue below.</p></div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300"><ShoppingCart className="h-4 w-4 text-emerald-300"/>{cartCount} item(s) in your basket</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {specializedCards.map((item,i)=>{const Icon=item.icon;const tone=item.tint==='purple'?'from-purple-500/20 to-indigo-500/5 border-purple-400/20 text-purple-300':item.tint==='rose'?'from-rose-500/20 to-orange-500/5 border-rose-400/20 text-rose-300':item.tint==='cyan'?'from-cyan-500/20 to-blue-500/5 border-cyan-400/20 text-cyan-300':'from-emerald-500/20 to-teal-500/5 border-emerald-400/20 text-emerald-300';return <motion.article key={item.title} initial={{opacity:0,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.06}} className={`group rounded-2xl border bg-gradient-to-br ${tone} p-5 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20`}><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950/50"><Icon className="h-5 w-5"/></span><h3 className="mt-4 text-sm font-extrabold text-white">{item.title}</h3><p className="mt-2 min-h-10 text-xs leading-5 text-slate-400">{item.description}</p><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-300">By consultation</p></motion.article>})}
        </div>
      </div>
    </section>

    <section id="service-catalogue" className="container mx-auto grid max-w-7xl scroll-mt-24 gap-7 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_370px] lg:px-8">
      <div className="min-w-0">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 to-[#0b1830] p-5 shadow-xl shadow-black/10 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.24em] text-emerald-300">Navstar service catalogue</p><h2 className="mt-2 font-[DM_Serif_Display] text-2xl text-white">All Services</h2><p className="mt-1 text-xs text-slate-400">Search, compare and add services to your basket.</p></div><span className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-200">{visible.length} listed</span></div>
          <div className="relative mt-5"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search services by name or code…" className="h-12 w-full rounded-xl border border-white/10 bg-slate-950/70 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/10"/></div>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{categories.map(item=><button key={item} onClick={()=>setCategory(item)} className={'shrink-0 rounded-full border px-4 py-2 text-[11px] font-bold transition '+(category===item?'border-emerald-400/40 bg-gradient-to-r from-emerald-600 to-blue-700 text-white shadow-md':'border-white/10 bg-slate-950/50 text-slate-400 hover:border-emerald-400/30 hover:text-white')}>{item}</button>)}</div>
        </div>
        {loadingServices?<div className="mt-5 rounded-2xl border border-white/10 bg-slate-900 p-10 text-center text-sm text-slate-400"><span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-2 border-emerald-400/20 border-t-emerald-400"/>{'Loading Navstar service catalogue…'}</div>:visible.length===0?<div className="mt-5 rounded-2xl border border-white/10 bg-slate-900 p-8 text-center"><p className="font-bold text-white">{services.length===0?'The service catalogue is not yet available.':'No services match your search.'}</p><p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">{services.length===0?'Please contact Navstar Digital Hub while the approved catalogue is being connected.':'Try another service name, category or reference code.'}</p>{services.length===0&&<div className="mt-4 flex flex-wrap justify-center gap-3"><a href="tel:+254797688576" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">Call Navstar</a><a href="https://wa.me/254797688576" target="_blank" rel="noreferrer" className="rounded-lg border border-emerald-500/40 px-4 py-2 text-sm font-bold text-emerald-300">WhatsApp</a></div>}</div>:<div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-2">{visible.map((service,i)=>{const inCart=cart.some(x=>x.service.id===service.id);return <motion.article key={service.id} initial={{opacity:0,y:12}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:Math.min(i*.025,.2)}} className="group flex min-h-[190px] flex-col rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 to-[#0a1428] p-4 shadow-md shadow-black/10 transition hover:-translate-y-0.5 hover:border-emerald-400/30 hover:shadow-xl hover:shadow-emerald-950/20"><div className="flex items-start justify-between gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 text-emerald-300"><FileText className="h-5 w-5"/></span><span className="max-w-[65%] rounded-full border border-white/10 bg-slate-950/60 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-400">{service.category}</span></div><p className="mt-3 text-[9px] font-bold tracking-[.18em] text-emerald-300">{service.reference||'NAVSTAR SERVICE'}</p><h3 className="mt-1 text-sm font-bold leading-5 text-white">{service.name}</h3><div className="mt-auto flex items-end justify-between gap-2 pt-4"><p className="text-sm font-extrabold text-emerald-300">{money(service.priceAmount,service.price)}</p><Button size="sm" onClick={()=>add(service)} className="h-8 rounded-lg bg-gradient-to-r from-emerald-600 to-blue-700 px-3 text-xs font-bold hover:from-emerald-500 hover:to-blue-600"><Plus className="mr-1 h-3.5 w-3.5"/>{inCart?'Add more':'Add'}</Button></div></motion.article>})}</div>}
        <div className="mt-7 rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-cyan-950/50 to-blue-950/30 p-5"><div className="flex items-center gap-2 text-sm font-extrabold text-cyan-200"><Sparkles className="h-4 w-4"/>Tailored ICT & Professional Support</div><p className="mt-2 text-xs leading-5 text-slate-400">Some specialised assignments require an initial discussion. Contact our team for a suitable assessment and quotation.</p><div className="mt-4 flex flex-wrap gap-2">{['Programming','Web Design','Graphic Design','Automation & Robotics','Computer Support'].map(tag=><span key={tag} className="rounded-full border border-cyan-300/15 bg-slate-950/40 px-3 py-1.5 text-[10px] font-semibold text-cyan-100">{tag}</span>)}</div></div>
      </div>

      <aside id="service-cart" className="lg:sticky lg:top-24 lg:self-start">
        <form onSubmit={checkout} className="rounded-2xl border border-white/10 bg-gradient-to-b from-slate-900 to-[#071326] p-5 shadow-2xl shadow-black/30">
          <div className="flex items-center justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-emerald-300">Your basket</p><h2 className="mt-1 font-[DM_Serif_Display] text-2xl text-white">Order Summary</h2></div><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 text-emerald-300"><ShoppingBag className="h-5 w-5"/></span></div>
          {!cart.length?<div className="my-5 rounded-xl border border-dashed border-white/15 bg-slate-950/40 p-6 text-center"><ShoppingCart className="mx-auto h-7 w-7 text-slate-600"/><p className="mt-2 text-sm font-semibold text-slate-300">Your cart is empty</p><p className="mt-1 text-xs text-slate-500">Add services from the catalogue.</p></div>:<div className="mt-4 max-h-[390px] space-y-4 overflow-y-auto pr-1">{cart.map(line=><div key={line.service.id} className="border-b border-white/10 pb-4 last:border-0"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold text-white">{line.service.name}</p><p className="mt-1 text-xs text-slate-400">{money(line.service.priceAmount,line.service.price)} each</p></div><button type="button" onClick={()=>remove(line.service.id)} className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10" aria-label="Remove service"><Trash2 className="h-4 w-4"/></button></div><div className="mt-2 flex items-center justify-between"><div className="flex items-center gap-2"><button type="button" onClick={()=>update(line.service.id,{quantity:Math.max(1,line.quantity-1)})} className="rounded-md border border-white/10 bg-slate-950 p-1 text-slate-200"><Minus className="h-3 w-3"/></button><span className="min-w-5 text-center text-sm font-bold text-white">{line.quantity}</span><button type="button" onClick={()=>update(line.service.id,{quantity:Math.min(1000,line.quantity+1)})} className="rounded-md border border-white/10 bg-slate-950 p-1 text-slate-200"><Plus className="h-3 w-3"/></button></div><span className="text-sm font-black text-emerald-300">KSh {((line.service.priceAmount||0)*line.quantity).toLocaleString('en-KE')}</span></div><textarea value={line.instructions} onChange={e=>update(line.service.id,{instructions:e.target.value})} placeholder="Job details: size, colour, pages, copies, deadline…" rows={2} className="mt-2 w-full rounded-lg border border-white/10 bg-slate-950/70 p-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-emerald-400/40"/></div>)}</div>}
          <div className="mt-4 border-t border-dashed border-white/15 pt-4"><div className="flex justify-between text-sm text-slate-400"><span>Items</span><span>{count}</span></div><div className="mt-2 flex justify-between text-lg font-black text-white"><span>Total</span><span className="text-emerald-300">KSh {total.toLocaleString('en-KE')}</span></div></div>
          <div className="mt-5 space-y-3"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-emerald-300">Customer details</p><input value={name} onChange={e=>setName(e.target.value)} required minLength={2} placeholder="Full name" className="h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-400/40"/><input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="Email address (for updates)" className="h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-400/40"/><input value={phone} onChange={e=>setPhone(e.target.value)} required inputMode="tel" placeholder="M-Pesa phone (+254…)" className="h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-400/40"/><textarea value={customerNotes} onChange={e=>setCustomerNotes(e.target.value)} placeholder="Additional order instructions (optional)" rows={2} className="w-full rounded-lg border border-white/10 bg-slate-950/70 p-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-400/40"/></div>
          <Button type="submit" disabled={busy||!cart.length} className="mt-5 h-12 w-full bg-gradient-to-r from-emerald-600 to-blue-700 font-bold text-white hover:from-emerald-500 hover:to-blue-600">{busy?'Processing your order…':'Continue to M-Pesa checkout'}</Button>
          {message&&<p role="status" aria-live="polite" className="mt-3 rounded-lg border border-white/10 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">{message}</p>}
          {orderRef&&!receipt&&<p className="mt-2 text-xs font-bold text-cyan-300">Keep your order reference: {orderRef}</p>}
          {receipt&&<div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-sm text-emerald-100"><p className="font-bold">M-Pesa payment confirmed</p><p className="mt-2">Order: <strong>{receipt.reference}</strong></p><p>M-Pesa code: <strong>{receipt.code}</strong></p><p>Amount: KSh {receipt.amount.toLocaleString('en-KE')}</p><p>Phone: {receipt.phone}</p>{receipt.date&&<p>Date received: {formatEATDateTime(receipt.date)}</p>}<button type="button" onClick={()=>downloadReceiptPdf(receipt)} className="mt-3 rounded-lg border border-emerald-300/40 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500/10">Download PDF receipt</button></div>}
          <p className="mt-3 text-[10px] leading-5 text-slate-500">Your M-Pesa PIN is entered only on the official Safaricom prompt. Service prices exclude any third-party government fees unless stated otherwise.</p>
        </form>
        <div className="mt-4 rounded-xl border border-white/10 bg-gradient-to-br from-[#071a38] to-[#063d4a] p-4 text-white"><p className="text-sm font-bold">Need help before ordering?</p><p className="mt-1 text-xs text-blue-100">Call or WhatsApp +254 797 688 576.</p><p className="mt-2 text-xs text-blue-100">P.O. BOX 546-50200 Bungoma, Kenya</p></div>
      </aside>
    </section>

    <button type="button" onClick={()=>document.getElementById("service-cart")?.scrollIntoView({behavior:"smooth",block:"start"})} className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-white/10 bg-gradient-to-r from-emerald-600 to-blue-700 px-5 py-3 text-sm font-bold text-white shadow-2xl shadow-black/40 ring-4 ring-[#050b1b]/80 hover:brightness-110"><ShoppingCart className="h-5 w-5"/><span>Cart · {count}</span><span className="rounded-full bg-white px-2 py-1 text-xs text-blue-900">KSh {total.toLocaleString("en-KE")}</span></button>

    <section id="contact-navstar" className="border-t border-white/10 bg-gradient-to-b from-[#071326] to-[#050b1b] py-12"><div className="container mx-auto px-4 sm:px-6 lg:px-8"><div className="mx-auto max-w-5xl rounded-3xl border border-white/10 bg-gradient-to-br from-[#071a35] via-blue-950 to-[#075985] p-6 text-white shadow-2xl sm:p-9"><p className="font-[Satisfy] text-lg text-cyan-200">We are ready to help</p><h2 className="mt-2 font-[DM_Serif_Display] text-3xl">Contact Navstar Digital Hub</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Choose how you would like to speak with Navstar. Start with our AI assistant, message our WhatsApp business number, or call us directly.</p><div className="mt-6 grid gap-3 sm:grid-cols-3"><Link to="/ai" className="rounded-2xl border border-white/20 bg-white/10 p-4 transition hover:bg-white/15"><span className="text-[10px] font-bold uppercase tracking-wide text-cyan-200">Option 1</span><h3 className="mt-2 font-extrabold">Chat with Navstar AI</h3><p className="mt-1 text-xs leading-5 text-blue-100">Get instant guidance about services, courses and support.</p><span className="mt-4 inline-flex rounded-lg bg-cyan-300 px-3 py-2 text-xs font-black text-slate-950">Start AI chat →</span></Link><a href="https://wa.me/254797688576?text=Hello%20Navstar%20Digital%20Hub%2C%20I%20need%20assistance." target="_blank" rel="noreferrer" className="rounded-2xl border border-emerald-300/40 bg-emerald-500/15 p-4 transition hover:bg-emerald-500/25"><span className="text-[10px] font-bold uppercase tracking-wide text-emerald-200">Option 2</span><h3 className="mt-2 font-extrabold">WhatsApp us</h3><p className="mt-1 text-xs leading-5 text-blue-100">Open a direct chat with our business number.</p><span className="mt-4 inline-flex rounded-lg bg-emerald-400 px-3 py-2 text-xs font-black text-emerald-950">WhatsApp · +254 797 688 576</span></a><a href="tel:+254797688576" className="rounded-2xl border border-amber-300/40 bg-amber-400/10 p-4 transition hover:bg-amber-400/15"><span className="text-[10px] font-bold uppercase tracking-wide text-amber-200">Option 3</span><h3 className="mt-2 font-extrabold">Call Navstar</h3><p className="mt-1 text-xs leading-5 text-blue-100">Speak to our team directly by phone.</p><span className="mt-4 inline-flex rounded-lg bg-amber-300 px-3 py-2 text-xs font-black text-slate-950">Call · 0797 688 576</span></a></div><p className="mt-6 text-center text-[10px] font-black tracking-[.24em] text-blue-200">NAVSTAR SYSTEMS</p></div></div></section>
    <section className="border-t border-white/10 bg-[#050b1b]"><div className="container mx-auto flex flex-col gap-4 px-4 py-9 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8"><div><h2 className="font-[DM_Serif_Display] text-2xl text-white">Looking for professional training?</h2><p className="mt-1 text-sm text-slate-400">Explore practical computer and digital skills courses at Navstar.</p></div><Button asChild variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10"><Link to="/courses">Browse courses <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></section>
  </main>;
}