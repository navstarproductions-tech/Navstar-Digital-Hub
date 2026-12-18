import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, Eye, Smartphone, Wallet, XCircle } from 'lucide-react';
import { PaymentProcessingIndicator } from '@/components/PaymentProcessingIndicator';
import { mpesaFeedback } from '@/lib/mpesa-feedback';

type Service = { id:string; name:string; category:string; price:string; priceAmount?:number|null; status:string };
type PaymentState = { id:string; reference:string; status:string; receiptNumber?:string; resultDescription?:string };

export function PayPage() {
  const [services,setServices]=useState<Service[]>([]);
  const [customerName,setCustomerName]=useState('');
  const [customerSignedIn,setCustomerSignedIn]=useState(false);
  const [phone,setPhone]=useState('');
  const [serviceId,setServiceId]=useState('');
  const [amount,setAmount]=useState('');
  const [description,setDescription]=useState('');
  const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState('');
  const [payment,setPayment]=useState<PaymentState|null>(null);
  const [paymentAuthenticated,setPaymentAuthenticated]=useState(false);
  const [servicesLoading,setServicesLoading]=useState(true);

  useEffect(()=>{let active=true;fetch('/api/customer/me',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(active&&data?.customer?.fullName){setCustomerName(data.customer.fullName);setCustomerSignedIn(true);}}).catch(()=>undefined);return()=>{active=false};},[]);

  useEffect(()=>{
    let active=true;
    fetch('/api/services').then(async response=>{if(!response.ok)throw new Error('Services are not available right now.');const data=await response.json() as {services?:Service[]};if(active)setServices((data.services||[]).filter(item=>item.status==='active'||item.status==='Active'));})
      .catch(error=>{if(active)setMessage(error instanceof Error?error.message:'Could not load services.');})
      .finally(()=>{if(active)setServicesLoading(false)});
    return()=>{active=false};
  },[]);

  const chooseService=(id:string)=>{
    setServiceId(id);
    const item=services.find(service=>service.id===id);
    if(item){setDescription(item.name);if(item.priceAmount)setAmount(String(item.priceAmount));}
  };

  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    let verifiedCustomerName=customerName.trim();
    if(!customerSignedIn){
      try{
        const sessionResponse=await fetch('/api/customer/me',{credentials:'same-origin',cache:'no-store'});
        const sessionData=sessionResponse.ok?await sessionResponse.json() as {customer?:{fullName?:string}}:null;
        if(sessionData?.customer?.fullName){verifiedCustomerName=sessionData.customer.fullName;setCustomerName(verifiedCustomerName);setCustomerSignedIn(true);}
      }catch{/* Guest checkout can still enter a name manually. */}
    }
    const value=Number(amount);
    if(!verifiedCustomerName||!phone.trim()||!description.trim()||!Number.isSafeInteger(value)||value<1||value>150000){setMessage('Enter a valid M-Pesa phone, description and amount (KSh 1–150,000).');return;}
    setLoading(true);setPayment(null);setMessage('Contacting Safaricom…');
    try{
      const requestResponse=await fetch('/api/service-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({manualPayment:true,customerName:verifiedCustomerName,phone,amount:value,description})});
      const requestData=await requestResponse.json() as {id?:string;reference?:string;error?:string};
      if(!requestResponse.ok||!requestData.id)throw new Error(requestData.error||'Could not register your payment.');
      const promptResponse=await fetch('/api/payments/stk-push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'service',reference:requestData.id,phone})});
      const prompt=await promptResponse.json() as {id?:string;error?:string;message?:string;authenticated?:boolean};
      if(!promptResponse.ok||!prompt.id)throw new Error(prompt.error||'Could not send the M-Pesa prompt.');
      setPaymentAuthenticated(Boolean(prompt.authenticated));
      setPayment({id:prompt.id,reference:requestData.reference||'',status:'pending'});
      setMessage(prompt.message||'M-Pesa prompt sent. Approve it on your phone.');
      for(let attempt=0;attempt<60;attempt+=1){
        const response=await fetch('/api/payments/stk-push?reference='+encodeURIComponent(prompt.id),{credentials:'same-origin',cache:'no-store'});
        const result=await response.json() as {payment?:{status:string;receipt_number?:string;result_description?:string};error?:string};
        if(!response.ok)throw new Error(result.error||'Could not verify payment status.');
        const status=result.payment?.status||'pending';
        if(status==='paid'){
          setPayment({id:prompt.id,reference:requestData.reference||'',status,receiptNumber:result.payment?.receipt_number});
          setMessage('Safaricom has confirmed your payment.');
          return;
        }
        if(status==='failed'){
          const reason=mpesaFeedback(result.payment?.result_description);
          setPayment({id:prompt.id,reference:requestData.reference||'',status,resultDescription:reason});
          setMessage(reason);
          return;
        }
        if(attempt<59)await new Promise(resolve=>window.setTimeout(resolve,1500));
      }
      setPayment({id:prompt.id,reference:requestData.reference||'',status:'pending'});
      setMessage('Safaricom has not sent a final response yet. Check your phone and M-Pesa messages before retrying, so you do not pay twice.');
    }catch(error){
      const reason=mpesaFeedback(error instanceof Error?error.message:'Payment could not be started.');
      setPayment({id:'',reference:'',status:'failed',resultDescription:reason});
      setMessage(reason);
    }finally{setLoading(false);}
  };

  const returnToDetails=()=>{setPayment(null);setMessage('');setPaymentAuthenticated(false);};
  const resetPayment=()=>{setPayment(null);setMessage('');setCustomerName('');setPhone('');setServiceId('');setAmount('');setDescription('');setPaymentAuthenticated(false);};

  return <main className="navstar-pay-card-page min-h-[70vh] bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-4 py-8 text-white sm:py-12">
    <div className="mx-auto max-w-4xl">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-200 hover:text-white"><ArrowLeft className="h-4 w-4"/>Back to Navstar</Link>
      <div className="mt-5 grid gap-5 lg:grid-cols-[.82fr_1.18fr]">
        <section className="rounded-3xl border border-white/10 bg-white/[.06] p-6 shadow-xl backdrop-blur">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/15 text-cyan-200"><Wallet className="h-6 w-6"/></span>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[.22em] text-cyan-300">NAVSTAR DIGITAL HUB</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight">Pay for a service</h1>
          <p className="mt-3 text-sm leading-6 text-blue-100">Pay for services, clear an outstanding balance or settle a service deficit using a secure M-Pesa prompt.</p>
          <span className="mt-5 inline-flex rounded-full border border-amber-300/50 bg-amber-300/10 px-3 py-1.5 text-[10px] font-black tracking-[.2em] text-amber-200">HOME OF TECHNOCRATS</span>
          <div className="mt-7 rounded-2xl border border-white/10 bg-slate-950/40 p-4"><p className="text-xs text-slate-400">Payment protection</p><p className="mt-1 text-sm leading-6 text-slate-200">Your receipt is issued only after Safaricom confirms payment. Never share your M-Pesa PIN.</p></div>
        </section>
        <section className="min-h-[420px] rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-7">
          {!payment&&!loading&&<form onSubmit={submit} className="space-y-4">
            <div><h2 className="text-xl font-extrabold">Payment details</h2><p className="mt-1 text-sm text-slate-500">Complete these details to receive an M-Pesa prompt.</p></div>
            {!customerSignedIn&&<div><label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="pay-name">Full name</label><input id="pay-name" value={customerName} onChange={event=>setCustomerName(event.target.value)} required className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="Your full name"/></div>}
            <div><label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="pay-phone">M-Pesa phone number</label><input id="pay-phone" value={phone} onChange={event=>setPhone(event.target.value)} required inputMode="tel" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="07XXXXXXXX"/></div>
            <div><label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="pay-service">Choose a service (optional)</label><select id="pay-service" value={serviceId} onChange={event=>chooseService(event.target.value)} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600">{servicesLoading?<option>Loading services…</option>:<option value="">Other / outstanding balance</option>}{services.map(item=><option key={item.id} value={item.id}>{item.name}{item.priceAmount?' — KSh '+Number(item.priceAmount).toLocaleString():''}</option>)}</select></div>
            <div><label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="pay-description">Description / account reference</label><input id="pay-description" value={description} onChange={event=>setDescription(event.target.value)} required className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600" placeholder="e.g. Printing balance, application fee"/></div>
            <div><label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="pay-amount">Amount (KSh)</label><input id="pay-amount" type="number" min="1" max="150000" step="1" value={amount} onChange={event=>setAmount(event.target.value)} required className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-lg font-extrabold text-slate-900 outline-none focus:border-blue-600" placeholder="Enter amount"/></div>
            <button disabled={loading} type="submit" className="flex h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 px-4 text-sm font-extrabold text-white shadow-lg shadow-blue-900/20 transition hover:brightness-110 disabled:opacity-60"><Smartphone className="mr-2 h-4 w-4"/>Send M-Pesa prompt</button>
            {message&&<p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
          </form>}
          {loading&&<PaymentProcessingIndicator state="processing" authenticated={paymentAuthenticated} title="Sending M-Pesa prompt" description="Your payment details are safely submitted. Approve the official Safaricom prompt on your phone."/>}
          {!loading&&payment?.status==='pending'&&<div className="py-8 text-center"><PaymentProcessingIndicator state="waiting" authenticated={paymentAuthenticated} title="Waiting for Safaricom" description={message}/><p className="mt-4 text-xs text-slate-500">Please check your phone. Do not submit another payment while this one is pending.</p></div>}
          {!loading&&payment?.status==='failed'&&<div className="py-8 text-center"><span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-rose-100 text-rose-700"><XCircle className="h-14 w-14"/></span><h2 className="mt-5 text-2xl font-black text-slate-950">Payment not completed</h2><p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-rose-800">{payment.resultDescription||message}</p><button type="button" onClick={returnToDetails} className="mt-6 w-full rounded-xl bg-blue-800 px-4 py-3 text-sm font-bold text-white hover:bg-blue-900">Return to payment details</button></div>}
          {!loading&&payment?.status==='paid'&&<div className="py-8 text-center"><span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-14 w-14"/></span><p className="mt-4 text-xs font-black tracking-[.2em] text-emerald-700">SAFARICOM CONFIRMED</p><h2 className="mt-2 text-2xl font-black text-slate-950">Payment successful</h2><p className="mt-2 text-sm text-slate-600">Reference: {payment.reference||'Recorded'}{payment.receiptNumber?' · M-Pesa receipt: '+payment.receiptNumber:''}</p><div className="mt-6 grid gap-2 sm:grid-cols-2"><Link to={`/payment-receipt/${payment.id}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-800 px-4 py-3 text-sm font-bold text-white"><Eye className="h-4 w-4"/>View receipt</Link><Link to={`/payment-receipt/${payment.id}?download=1`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-900"><Download className="h-4 w-4"/>Download PDF</Link></div><button type="button" onClick={resetPayment} className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Pay again</button></div>}
        </section>
      </div>
    </div>
  </main>;
}
