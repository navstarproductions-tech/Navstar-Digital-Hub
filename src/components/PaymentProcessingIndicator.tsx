import { CheckCircle2, CircleAlert, LoaderCircle, ShieldCheck, Smartphone } from 'lucide-react';

type Props = {
  state: 'processing' | 'waiting' | 'success' | 'error';
  authenticated?: boolean;
  title: string;
  description: string;
};

export function PaymentProcessingIndicator({ state, authenticated = false, title, description }: Props) {
  const complete = state === 'success';
  const failed = state === 'error';
  return <section role="status" aria-live="polite" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-lg sm:p-6">
    <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-slate-50 shadow-inner">
      <div className={complete ? 'flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50' : failed ? 'flex h-24 w-24 items-center justify-center rounded-full bg-rose-100 text-rose-700 ring-8 ring-rose-50' : 'flex h-24 w-24 items-center justify-center rounded-full border-[9px] border-slate-200 border-t-blue-700 border-r-cyan-500 animate-spin'}>
        {complete ? <CheckCircle2 className="h-14 w-14" strokeWidth={2.5}/> : failed ? <CircleAlert className="h-14 w-14"/> : <Smartphone className="h-10 w-10 text-blue-700"/>}
      </div>
    </div>
    <h3 className="mt-4 text-lg font-extrabold text-slate-900">{title}</h3>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{description}</p>
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {authenticated && <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><ShieldCheck className="h-4 w-4"/>Account authenticated <CheckCircle2 className="h-4 w-4"/></span>}
      {complete && <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4"/>Safaricom confirmation received</span>}
      {!complete && !failed && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500"><LoaderCircle className="h-3.5 w-3.5 animate-spin"/>Secure payment verification in progress</span>}
    </div>
  </section>;
}
