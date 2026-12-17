import { useState } from 'react';
import { Bot, MessageCircle, Phone, Send, ShieldCheck, ExternalLink, Sparkles, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';

type ChatMessage = { role: 'user' | 'assistant'; content: string };
const QUICK = ['What services does Navstar offer?','How can I create a CV?','Where is Navstar Digital Hub located?','How can I join computer classes?'];

export function CustomerCommunicationWorkspace() {
  const [messages,setMessages] = useState<ChatMessage[]>([{role:'assistant',content:'Hello! I am the Navstar Digital Hub test assistant. Ask me about our services, courses, CV support or how to contact the team.'}]);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [mode,setMode] = useState<'ai'|'whatsapp'>('ai');
  const send = async (value = draft) => {
    const question=value.trim(); if(!question||busy)return;
    const next=[...messages,{role:'user' as const,content:question}];
    setMessages(next);setDraft('');setBusy(true);setError('');
    try {
      const response=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({context:'public',messages:next.map(item=>({role:item.role,content:item.content}))})});
      const data=await response.json() as {answer?:string;response?:string;error?:string};
      if(!response.ok)throw new Error(data.error||'Navstar AI is not available right now.');
      const answer=data.answer||data.response||'I could not prepare a reply. Please try again.';
      setMessages(current=>[...current,{role:'assistant',content:answer}]);
    } catch(e) {setError(e instanceof Error?e.message:'The test message could not be sent.');}
    finally{setBusy(false);}
  };
  return <div className="space-y-5 text-slate-900">
    <header className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#071a35] via-blue-950 to-[#075985] p-5 text-white">
      <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">NAVSTAR DIGITAL HUB</p>
      <h2 className="mt-1 text-2xl font-black">Customer Communication Centre</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-blue-100">Test the Navstar AI assistant and prepare the official WhatsApp channel. This workspace is additive and does not replace existing services or customer support tools.</p>
      <p className="mt-4 text-center text-[10px] font-black tracking-[.24em] text-blue-200">NAVSTAR SYSTEMS</p>
    </header>
    <div className="grid gap-3 md:grid-cols-2">
      <button type="button" onClick={()=>setMode('ai')} className={'rounded-2xl border p-4 text-left '+(mode==='ai'?'border-blue-700 bg-blue-50 ring-2 ring-blue-100':'bg-white hover:bg-slate-50')}><Bot className="h-6 w-6 text-blue-800"/><h3 className="mt-2 font-bold">Test Navstar AI</h3><p className="mt-1 text-xs text-slate-600">Send real test questions to the existing Navstar AI endpoint.</p></button>
      <button type="button" onClick={()=>setMode('whatsapp')} className={'rounded-2xl border p-4 text-left '+(mode==='whatsapp'?'border-emerald-700 bg-emerald-50 ring-2 ring-emerald-100':'bg-white hover:bg-slate-50')}><MessageCircle className="h-6 w-6 text-emerald-700"/><h3 className="mt-2 font-bold">WhatsApp connection</h3><p className="mt-1 text-xs text-slate-600">Review setup steps and test the existing business chat link.</p></button>
    </div>
    {mode==='ai'?<section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="flex items-center justify-between border-b bg-slate-50 p-4"><div><h3 className="font-bold">Navstar AI · Test conversation</h3><p className="text-xs text-slate-500">Public assistant context · no WhatsApp message is sent from this panel</p></div><span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold text-emerald-800">AI test</span></div><div className="max-h-[430px] min-h-[240px] space-y-3 overflow-y-auto bg-slate-50 p-4">{messages.map((message,index)=><div key={index} className={'flex '+(message.role==='user'?'justify-end':'justify-start')}><div className={'max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 '+(message.role==='user'?'bg-blue-800 text-white':'border bg-white text-slate-800')}>{message.content}</div></div>)}{busy&&<p className="text-xs text-slate-500">Navstar AI is preparing a reply…</p>}</div><div className="flex flex-wrap gap-2 border-t p-3">{QUICK.map(question=><button key={question} type="button" disabled={busy} onClick={()=>void send(question)} className="rounded-full border bg-white px-3 py-2 text-left text-[11px] font-semibold text-slate-700 hover:border-blue-400 disabled:opacity-50">{question}</button>)}</div><form onSubmit={event=>{event.preventDefault();void send();}} className="flex gap-2 border-t p-3"><input value={draft} onChange={event=>setDraft(event.target.value)} placeholder="Type a test customer question…" className="h-11 min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none focus:border-blue-500" /><Button type="submit" disabled={busy||!draft.trim()}><Send className="mr-2 h-4 w-4"/>Send</Button></form>{error&&<p role="alert" className="border-t border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}</section>:<section className="space-y-4 rounded-2xl border bg-white p-5"><div className="flex items-center gap-2"><Info className="h-5 w-5 text-amber-600"/><h3 className="font-bold">WhatsApp Business API setup</h3></div><p className="text-sm leading-6 text-slate-600">Your business number is <strong>+254 797 688 576</strong>. The public WhatsApp button opens a normal WhatsApp conversation now. Automated inbound replies and sending PDF files from Navstar require the official WhatsApp Cloud API credentials and webhook verification.</p><ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700"><li>Create a Meta developer app and add the WhatsApp product when Meta allows your account to register it.</li><li>Obtain the WhatsApp Business Account ID, Phone Number ID and a system-user access token.</li><li>Store credentials as Cloudflare Worker secrets, never in this page or browser storage.</li><li>Configure the webhook URL and verification token in Meta, then subscribe to messages.</li><li>Run an inbound and outbound test before enabling customer automation.</li></ol><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={()=>window.open('https://wa.me/254797688576?text=Hello%20Navstar%20Digital%20Hub%2C%20I%20am%20testing%20the%20WhatsApp%20contact%20link.','_blank','noopener,noreferrer')}><MessageCircle className="mr-2 h-4 w-4"/>Test WhatsApp contact link</Button><Button type="button" variant="outline" onClick={()=>window.open('tel:+254797688576','_self')}><Phone className="mr-2 h-4 w-4"/>Call business number</Button><Button type="button" variant="outline" onClick={()=>window.open('https://developers.facebook.com/docs/whatsapp/cloud-api/get-started','_blank','noopener,noreferrer')}><ExternalLink className="mr-2 h-4 w-4"/>Official API guide</Button></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Connection status: Not yet connected.</strong> This is deliberate: no fake WhatsApp messages are displayed as delivered. Meta's account security restriction must be cleared and the official credentials configured before live automation can start.</div></section>}
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-5 text-blue-900"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0"/><p>Security: never paste access tokens, app secrets or verification tokens into chat or public website fields. Configure them as encrypted Cloudflare secrets.</p></div>
  </div>;
}
