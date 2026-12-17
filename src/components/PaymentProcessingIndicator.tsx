import { CheckCircle2, CircleAlert, LoaderCircle, ShieldCheck, Smartphone } from 'lucide-react';
import { createPortal } from 'react-dom';

type Props = {
  state: 'processing' | 'waiting' | 'success' | 'error';
  authenticated?: boolean;
  title: string;
  description: string;
};

export function PaymentProcessingIndicator({ state, authenticated = false, title, description }: Props) {
  const complete = state === 'success';
  const failed = state === 'error';
  const content = <section role="status" aria-live="polite" className="w-full max-w-sm rounded-3xl border border-white/70 bg-white p-6 text-center shadow-2xl sm:p-8">
    <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full bg-blue-50 shadow-inner ring-1 ring-blue-100">
      <div className={complete ? 'flex h-28 w-28 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50' : failed ? 'flex h-28 w-28 items-center justify-center rounded-full bg-rose-100 text-rose-700 ring-8 ring-rose-50' : 'flex h-28 w-28 items-center justify-center rounded-full border-[10px] border-slate-200 border-t-blue-800 border-r-emerald-500 animate-spin'}>
        {complete ? <CheckCircle2 className="h-14 w-14" strokeWidth={2.5}/> : failed ? <CircleAlert className="h-14 w-14"/> : <Smartphone className="h-11 w-11 text-blue-800"/>}
      </div>
    </div>
    <h3 className="mt-5 text-lg font-extrabold text-slate-950">{title}</h3>
    <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-600">{description}</p>
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {authenticated && <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><ShieldCheck className="h-4 w-4"/>Account authenticated <CheckCircle2 className="h-4 w-4"/></span>}
      {complete && <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4"/>Safaricom confirmation received</span>}
      {!complete && !failed && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500"><LoaderCircle className="h-3.5 w-3.5 animate-spin"/>Secure payment verification in progress</span>}
    </div>
  </section>;

  // Keep the large rotating indicator above the entire interface while a request
  // is actively being sent. Completed and timed-out states remain inline so
  // their feedback and next actions are still accessible.
  if ((state === 'processing' || state === 'waiting') && typeof document !== 'undefined') {
    return createPortal(
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 px-4 py-8 backdrop-blur-sm" role="presentation">
        {content}
      </div>,
      document.body,
    );
  }

  return <div className="mt-4 flex justify-center">{content}</div>;
}
