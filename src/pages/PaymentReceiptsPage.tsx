import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, ReceiptText } from 'lucide-react';
import { formatEATDateTime } from '@/lib/datetime';
import { downloadReceiptElementPdf } from '@/lib/receipt-pdf';

type PaymentRow={id:string;purpose:string;display_reference:string|null;receipt_number:string|null;mpesa_receipt:string|null;amount:number;phone:string;status:string;updated_at:string;payer_name:string;description:string};
type Receipt={businessName:string;motto:string;receiptNumber:string;paymentReference:string;paymentPurpose:string;payerName:string;payerReference:string;description:string;phone:string;amount:number;currency:string;paymentMethod:string;mpesaReceipt:string;transactionDate:string;issuedAt:string;status:string;businessAddress?:string;businessLocation?:string;businessPhones?:string;businessEmail?:string};

function money(value:number){return new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES',maximumFractionDigits:0}).format(value)}
function ReceiptDocument({receipt,elementRef}:{receipt:Receipt;elementRef:{current:HTMLDivElement|null}}){
 const qrPayload=encodeURIComponent(['Navstar Digital Hub','OFFICIAL PAYMENT RECEIPT','Receipt: '+receipt.receiptNumber,'Reference: '+receipt.paymentReference,'M-Pesa: '+receipt.mpesaReceipt,'Amount: KES '+receipt.amount,'Status: '+receipt.status,'Received: '+formatEATDateTime(receipt.transactionDate)].join(' | '));
 const qrUrl='https://api.qrserver.com/v1/create-qr-code/?size=190x190&margin=8&data='+qrPayload;
 return <div ref={elementRef} className="mx-auto max-w-3xl overflow-hidden bg-white shadow-xl print:max-w-none print:shadow-none">
  <header className="flex flex-wrap items-center justify-between gap-5 border-b-4 border-amber-400 bg-gradient-to-r from-blue-950 via-blue-800 to-teal-800 p-6 text-white sm:p-8">
   <div className="flex min-w-0 items-center gap-4"><div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-white p-2"><img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub official logo" className="max-h-full max-w-full object-contain"/></div><div><h1 className="text-xl font-black tracking-wide">Navstar Digital Hub</h1><p className="mt-1 text-[10px] font-black tracking-[.2em] text-amber-200">Home of Technocrats</p><p className="mt-2 text-[10px] leading-5 text-blue-100">0797 688 576 · 0706 637 485<br/>navstardigitalhub@gmail.com · P.O. Box 546-50200, Bungoma, Kenya</p></div></div>
   <div className="sm:text-right"><p className="text-[10px] font-black tracking-[.18em] text-blue-100">OFFICIAL DIGITAL DOCUMENT</p><h2 className="mt-1 text-xl font-black">PAYMENT RECEIPT</h2><p className="mt-2 inline-block rounded-lg border-2 border-rose-200 bg-rose-50 px-3 py-2 text-sm font-black tracking-wide text-rose-700">SERIAL: {receipt.receiptNumber}</p><p className="mt-2 text-[10px] text-blue-100">Generated: {formatEATDateTime(receipt.issuedAt)}</p></div>
  </header>
  <div className="p-6 sm:p-8">
   <div className="inline-flex rounded-full bg-emerald-100 px-3 py-1.5 text-[10px] font-black tracking-wider text-emerald-800">✓ PAYMENT RECEIVED · {receipt.status}</div>
   <div className="mt-6 grid gap-4 sm:grid-cols-2"><section className="rounded-xl border border-slate-200 p-4"><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Received from</p><p className="mt-2 font-extrabold text-slate-950">{receipt.payerName}</p>{receipt.payerReference&&<p className="mt-1 text-xs text-slate-600">Reference: {receipt.payerReference}</p>}<p className="mt-1 text-xs text-slate-600">{receipt.phone}</p></section><section className="rounded-xl border border-slate-200 p-4"><p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Payment details</p><p className="mt-2 text-sm font-bold text-slate-900">{receipt.paymentMethod}</p><p className="mt-1 text-xs text-slate-600">Received: {formatEATDateTime(receipt.transactionDate)}</p><p className="mt-1 text-xs text-slate-600">Reference: {receipt.paymentReference}</p><p className="mt-1 text-xs text-slate-600">M-Pesa code: <strong>{receipt.mpesaReceipt||'Not supplied'}</strong></p></section></div>
   <div className="mt-6 overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-emerald-50"><div className="flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-[10px] font-black tracking-[.18em] text-blue-800">AMOUNT RECEIVED</p><p className="mt-1 text-xs text-slate-600">{receipt.description}</p></div><p className="text-3xl font-black tabular-nums text-emerald-800">{money(receipt.amount)}</p></div><div className="border-t border-blue-200 px-5 py-3 text-xs font-bold text-blue-950">TOTAL PAID · {money(receipt.amount)}</div></div>
   <div className="mt-5 rounded-xl border-l-4 border-teal-600 bg-teal-50 p-4 text-xs leading-6 text-teal-950"><strong>Payment confirmation</strong><br/>This receipt is issued for a payment confirmed by the payment service provider. The Navstar receipt serial is separate from the Safaricom transaction code.</div>
   <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5"><div className="max-w-md text-xs leading-6 text-slate-600"><strong className="text-slate-900">Digital receipt QR code</strong><br/>Scan to read the receipt serial, payment reference, amount and confirmation status.<br/><strong className="text-blue-900">Navstar Digital Hub · Home of Technocrats</strong></div><img src={qrUrl} alt="QR code for this payment receipt" className="h-28 w-28 rounded-lg border border-slate-200 bg-white p-1"/></div>
   <footer className="mt-6 flex flex-wrap justify-between gap-3 border-t-2 border-blue-800 pt-4 text-[10px] text-slate-500"><div><strong className="text-blue-950">Thank you for your payment.</strong><br/>Electronically generated by Navstar Digital Hub.</div><div className="text-right">Official receipt · No physical signature required<br/>Generated in East Africa Time (EAT)</div></footer>
  </div>
 </div>
}

export function AdminReceiptPreview({id,onClose}:{id:string;onClose:()=>void}){
 const [receipt,setReceipt]=useState<Receipt|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const receiptElement=useRef<HTMLDivElement>(null);
 useEffect(()=>{let active=true;setLoading(true);setError('');setReceipt(null);
  fetch('/api/payments/receipt?id='+encodeURIComponent(id),{credentials:'same-origin'})
   .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not load receipt.');if(active)setReceipt(data.receipt||null);})
   .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Could not load receipt.');})
   .finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[id]);
 const download=()=>{if(!receipt||!receiptElement.current)return;void downloadReceiptElementPdf(receiptElement.current,`Navstar-Payment-Receipt-${receipt.receiptNumber}.pdf`).catch(reason=>window.alert(reason instanceof Error?reason.message:'The PDF could not be downloaded.'));};
 return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label="Official payment receipt">
  <div className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-100 shadow-2xl">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3">
    <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-blue-700">Navstar Digital Hub · Admin Portal</p><h2 className="font-black text-slate-950">Receipt preview {receipt?.receiptNumber ? '· '+receipt.receiptNumber : ''}</h2></div>
    <div className="flex items-center gap-2"><button type="button" onClick={download} disabled={!receipt||loading} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Download className="h-4 w-4"/>Download PDF</button><button type="button" onClick={onClose} className="rounded-lg border px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Close</button></div>
   </div>
   <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">{loading?<p className="p-10 text-center text-sm text-slate-600">Loading official receipt…</p>:error?<p role="alert" className="rounded-xl bg-rose-50 p-5 text-sm text-rose-800">{error}</p>:receipt?<ReceiptDocument receipt={receipt} elementRef={receiptElement}/>:<p className="p-8 text-center text-sm text-slate-600">Receipt details are unavailable.</p>}</div>
  </div>
 </div>;
}

export function PaymentReceiptsPage(){
 const {id}=useParams();
 const autoDownloadTriggered=useRef(false);
 const [payments,setPayments]=useState<PaymentRow[]>([]);
 const [receipt,setReceipt]=useState<Receipt|null>(null);
 const receiptElement=useRef<HTMLDivElement>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [backPath,setBackPath]=useState('/admin/receipts');
 useEffect(()=>{let active=true;fetch('/api/auth/me',{credentials:'same-origin'}).then(response=>response.json()).then(data=>{if(active&&data.user?.role==='student')setBackPath('/student-portal');}).catch(()=>undefined);setLoading(true);setError('');
  const url=id?'/api/payments/receipt?id='+encodeURIComponent(id):'/api/admin/payments';
  fetch(url,{credentials:'same-origin'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not load payment records.');if(!active)return;if(id)setReceipt(data.receipt);else setPayments(data.payments||[]);}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Could not load records.');}).finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false};
 },[id]);
 const download=()=>{if(!receipt||!receiptElement.current)return;void downloadReceiptElementPdf(receiptElement.current,`Navstar-Payment-Receipt-${receipt.receiptNumber}.pdf`).catch(error => window.alert(error instanceof Error ? error.message : 'The PDF could not be downloaded.'));};
 useEffect(()=>{autoDownloadTriggered.current=false;},[id]);
 useEffect(()=>{
  if(!id||!receipt||!window.location.search.includes('download=1')||autoDownloadTriggered.current)return;
  autoDownloadTriggered.current=true;
  const timer=window.setTimeout(()=>{if(receiptElement.current)void downloadReceiptElementPdf(receiptElement.current,`Navstar-Payment-Receipt-${receipt.receiptNumber}.pdf`).catch(error=>window.alert(error instanceof Error?error.message:'The PDF could not be downloaded.'));},350);
  return()=>window.clearTimeout(timer);
 },[id,receipt]);
 if(loading)return <main className="min-h-[60vh] bg-slate-50 p-8 text-center text-sm text-slate-600">Loading payment records…</main>;
 if(error)return <main className="min-h-[60vh] bg-slate-50 px-4 py-12"><div className="mx-auto max-w-xl rounded-2xl border bg-white p-7"><h1 className="text-xl font-black text-slate-950">Payment records</h1><p role="alert" className="mt-3 text-sm text-rose-700">{error}</p><Link to="/admin" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700"><ArrowLeft className="h-4 w-4"/>Return to admin</Link></div></main>;
 if(id&&receipt)return <main className="min-h-[70vh] bg-slate-100 px-3 py-8 sm:px-6 print:bg-white print:p-0"><div className="mx-auto mb-5 flex max-w-3xl flex-wrap items-center justify-between gap-3 print:hidden"><Link to={backPath} className="inline-flex items-center gap-2 text-sm font-bold text-slate-700"><ArrowLeft className="h-4 w-4"/>{backPath === '/student-portal' ? 'Back to Student Portal' : 'All payment receipts'}</Link><button onClick={download} className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-bold text-white"><Download className="h-4 w-4"/>Download PDF receipt</button></div><ReceiptDocument receipt={receipt} elementRef={receiptElement}/><style>{'@media print { body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4 portrait; margin: 10mm; } }'}</style></main>;
 return <main className="min-h-[70vh] bg-slate-50 px-4 py-10 sm:py-14"><div className="mx-auto max-w-6xl"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black tracking-[.2em] text-blue-700">FINANCE MANAGEMENT</p><h1 className="mt-2 text-3xl font-black text-slate-950">Confirmed payment receipts</h1><p className="mt-2 text-sm text-slate-600">View confirmed transactions and download official Navstar PDF receipts.</p></div><Link to="/admin" className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-bold text-slate-700"><ArrowLeft className="h-4 w-4"/>Admin dashboard</Link></div>
 <div className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center gap-3 border-b p-5"><ReceiptText className="h-5 w-5 text-blue-800"/><div><h2 className="font-bold text-slate-950">Payment history</h2><p className="text-xs text-slate-500">{payments.length} latest confirmed payments</p></div></div><div className="divide-y">{payments.map(payment=><article key={payment.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center"><div className="min-w-0"><p className="font-bold text-slate-950">{payment.payer_name}</p><p className="mt-1 text-sm text-slate-600">{payment.description} · {payment.phone}</p><p className="mt-1 text-xs text-slate-500">Navstar receipt: {payment.receipt_number||'Pending number'} · M-Pesa: {payment.mpesa_receipt||'—'} · {formatEATDateTime(payment.updated_at)}</p></div><div className="flex items-center justify-between gap-4 sm:justify-end"><p className="font-black tabular-nums text-slate-950">{money(payment.amount)}</p><Link to={'/payment-receipt/'+payment.id} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3 py-2 text-xs font-bold text-white"><FileText className="h-4 w-4"/>Receipt PDF</Link></div></article>)}{payments.length===0&&<p className="p-7 text-center text-sm text-slate-500">No confirmed payments are available yet.</p>}</div></div>
 </div></main>
}
