import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Stage='email'|'channel'|'otp'|'password'|'complete'|'expired';
type Channel='email'|'sms';
type RecoveryResponse={error?:string;valid?:boolean;email?:string;phone?:string;available?:{email:boolean;sms:boolean};sent?:boolean;reused?:boolean;destination?:string;expiresInSeconds?:number;message?:string;resetToken?:string;verified?:boolean;recovered?:boolean};
export function StudentRecoveryPage(){
 const navigate=useNavigate();
 const [stage,setStage]=useState<Stage>('email');
 const [email,setEmail]=useState('');
 const [maskedEmail,setMaskedEmail]=useState('');
 const [maskedPhone,setMaskedPhone]=useState('');
 const [available,setAvailable]=useState({email:false,sms:false});
 const [channel,setChannel]=useState<Channel>('email');
 const [destination,setDestination]=useState('');
 const [otpExpiresInSeconds,setOtpExpiresInSeconds]=useState(600);
 const [otp,setOtp]=useState('');
 const [token,setToken]=useState('');
 const [password,setPassword]=useState('');
 const [confirm,setConfirm]=useState('');
 const [status,setStatus]=useState('');
 const [loading,setLoading]=useState(false);
 const strong=password.length>=6&&password.length<=200&&[/[A-Z]/.test(password),/[a-z]/.test(password),/[0-9]/.test(password),/[^A-Za-z0-9]/.test(password)].filter(Boolean).length>=3;

 useEffect(()=>{ const resetToken=new URLSearchParams(window.location.search).get('token'); if(!resetToken)return; let active=true; setToken(resetToken); setLoading(true); fetch('/api/auth/recovery/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'validate',resetToken})}).then(async response=>{const data=await response.json().catch(()=>({}));if(!response.ok||!data.valid)throw new Error(data.error||'This password reset link has expired. Please request a new link.');if(active){setStage('password');setStatus('Secure email reset link validated. Choose and confirm your new password.');}}).catch(error=>{if(active){setStage('expired');setStatus(error instanceof Error?error.message:'This password reset link has expired. Please request a new link.');setToken('');}}).finally(()=>{if(active)setLoading(false);}); return()=>{active=false;}; },[]);

 const post=async(path:string,body:Record<string,unknown>,headers:Record<string,string>={})=>{
   const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
   const data=await response.json() as RecoveryResponse;
   if(!response.ok)throw new Error(data.error||'The request could not be completed.');
   return data;
 };
 const validateEmail=async(e:FormEvent<HTMLFormElement>)=>{
   e.preventDefault();setLoading(true);setStatus('');
   try{
     const data=await post('/api/auth/recovery/request',{action:'validate',email});
     if(!data.valid)throw new Error(data.error||'Student account validation failed.');
     setMaskedEmail(data.email||'');setMaskedPhone(data.phone||'');setAvailable(data.available||{email:false,sms:false});
     setChannel(data.available?.email?'email':'sms');
     setStatus(data.message||'Student account validated. Choose a delivery method.');
     setStage('channel');
   }catch(error){setStatus(error instanceof Error?error.message:'Student account validation failed.');}
   finally{setLoading(false);}
 };
 const sendOtp=async(selected:Channel)=>{
   setLoading(true);setStatus('');
   try{
     const data=await post('/api/auth/recovery/request',{action:'send',email,channel:selected});
     if(!data.sent)throw new Error(data.error||'The verification code could not be sent.');
     setChannel(data.channel||selected);setDestination(data.destination||'');setOtpExpiresInSeconds(data.expiresInSeconds||600);setOtp('');
     setStatus(data.message||'Verification code sent.');setStage('otp');
   }catch(error){setStatus(error instanceof Error?error.message:'Could not send verification code.');}
   finally{setLoading(false);}
 };
 const sendLink=async()=>{setLoading(true);setStatus('');try{const data=await post('/api/auth/recovery/request',{action:'send_link',email});if(!data.sent)throw new Error(data.error||'The password-reset link could not be sent.');setStatus(data.message||'A secure reset link has been sent to your registered email address. It expires in 10 minutes.');}catch(error){setStatus(error instanceof Error?error.message:'Could not send the password-reset link.');}finally{setLoading(false);}};
 const verifyOtp=async(e:FormEvent<HTMLFormElement>)=>{
   e.preventDefault();setLoading(true);setStatus('');
   try{
     const data=await post('/api/auth/recovery/verify',{identifier:email,channel,otp});
     if(!data.resetToken)throw new Error(data.error||'Verification failed.');
     setToken(data.resetToken);setStatus(data.message||'Contact verified.');setStage('password');
   }catch(error){setStatus(error instanceof Error?error.message:'OTP verification failed.');}
   finally{setLoading(false);}
 };
 const complete=async(e:FormEvent<HTMLFormElement>)=>{
   e.preventDefault();if(!strong||password!==confirm)return;
   setLoading(true);setStatus('');
   try{
     const data=await post('/api/auth/recovery/complete',{password,confirmPassword:confirm},{Authorization:'Bearer '+token});
     if(!data.recovered)throw new Error(data.error||'Password reset failed.');
     setToken('');setPassword('');setConfirm('');setStatus(data.message||'Password reset successfully.');setStage('complete');
   }catch(error){const message=error instanceof Error?error.message:'Password reset failed.';setStatus(message);if(new URLSearchParams(window.location.search).has('token')&&/expired|already been used|invalid/i.test(message)){setStage('expired');setToken('');}}
   finally{setLoading(false);}
 };
 const resetToEmail=()=>{setStage('email');setOtp('');setToken('');setPassword('');setConfirm('');setStatus('Enter your registered student email address to begin again.');};

 return <main className="flex min-h-screen items-center justify-center bg-[#f2f8fa] px-4 py-10"><section className="w-full max-w-xl overflow-hidden rounded-3xl border border-cyan-100 bg-white shadow-xl">
  <header className="bg-gradient-to-br from-cyan-950 via-sky-900 to-blue-950 px-7 py-7 text-white">
   <div className="flex items-center gap-3"><ShieldCheck className="h-8 w-8 text-cyan-200"/><div><p className="text-xs font-black uppercase tracking-widest text-cyan-200">HOME OF TECHNOCRATS</p><p className="text-sm">NAVSTAR DIGITAL HUB</p></div></div>
   <h1 className="mt-6 text-2xl font-black">{stage==='complete'?'Password reset complete':stage==='expired'?'Reset link expired':'Forgot your password?'}</h1>
   <p className="mt-2 text-sm text-slate-200">Reset your student password securely using an email link or a one-time verification code.</p>
  </header>
  <div className="p-6 sm:p-9">
   <div className="mb-7 grid grid-cols-4 gap-2">{['Email','Choose OTP','Verify','New password'].map((v,i)=><div key={v}><div className={'h-1.5 rounded-full '+(stage==='complete'||i<(['email','channel','otp','password','complete'].indexOf(stage))?'bg-emerald-500':'bg-slate-200')}/><p className="mt-2 text-center text-[10px] font-bold sm:text-[11px]">{v}</p></div>)}</div>

   {stage==='email'&&<form onSubmit={validateEmail} className="space-y-5">
    <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4 text-sm leading-6 text-cyan-950">Enter the email address registered on your student account. Navstar will validate the account first, then show the registered contact methods available for OTP delivery.</div>
    <div className="space-y-2"><Label htmlFor="recovery-email">Registered student email address</Label><Input id="recovery-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com" className="h-12"/></div>
    <Button type="submit" disabled={loading||!email.trim()} className="h-12 w-full bg-cyan-800">{loading?'Validating student account…':'Validate student account'}</Button>
   </form>}

   {stage==='channel'&&<div className="space-y-5">
    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-950"><CheckCircle2 className="mr-2 inline h-5 w-5"/>Student account validated successfully.<p className="mt-2 text-xs">Registered email: <strong>{maskedEmail||'Not available'}</strong></p><p className="mt-1 text-xs">Registered phone: <strong>{maskedPhone||'Not available'}</strong></p></div>
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex items-start gap-3"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800"/><div><p className="text-sm font-extrabold text-emerald-950">Email me a direct password-reset link</p><p className="mt-1 text-xs leading-5 text-emerald-900">Open the link from your registered email, then set a new password directly. No OTP is required. The link expires after 10 minutes and works only once.</p></div></div><Button type="button" disabled={loading||!available.email} onClick={()=>void sendLink()} className="mt-3 h-11 w-full bg-emerald-700">{loading?'Sending secure link…':'Send password-reset link to email'}</Button></div>
    <div><h2 className="font-bold text-slate-900">Choose where to receive your OTP</h2><p className="mt-1 text-sm text-slate-500">Select one of the contact methods registered to this student account.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">
     <button type="button" disabled={loading||!available.email} onClick={()=>setChannel('email')} className={'rounded-xl border p-4 text-left transition '+(channel==='email'?'border-cyan-700 bg-cyan-50 ring-2 ring-cyan-700/15':'border-slate-200 bg-white hover:border-cyan-400')+' disabled:cursor-not-allowed disabled:opacity-40'}><Mail className="mb-3 h-6 w-6 text-cyan-800"/><span className="block text-sm font-extrabold">Email OTP</span><span className="mt-1 block break-all text-xs text-slate-500">{maskedEmail||'No registered email'}</span></button>
     <button type="button" disabled={loading||!available.sms} onClick={()=>setChannel('sms')} className={'rounded-xl border p-4 text-left transition '+(channel==='sms'?'border-cyan-700 bg-cyan-50 ring-2 ring-cyan-700/15':'border-slate-200 bg-white hover:border-cyan-400')+' disabled:cursor-not-allowed disabled:opacity-40'}><MessageSquare className="mb-3 h-6 w-6 text-cyan-800"/><span className="block text-sm font-extrabold">SMS OTP</span><span className="mt-1 block text-xs text-slate-500">{maskedPhone||'No registered phone number'}</span></button>
    </div>
    <Button type="button" disabled={loading||!available[channel]} onClick={()=>void sendOtp(channel)} className="h-12 w-full bg-cyan-800">{loading?'Sending OTP…':`Send OTP by ${channel==='sms'?'SMS':'email'}`}</Button>
    <button type="button" disabled={loading} onClick={resetToEmail} className="w-full text-sm font-bold text-cyan-800">Use a different email address</button>
   </div>}

   {stage==='otp'&&<form onSubmit={verifyOtp} className="space-y-5">
    <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950"><CheckCircle2 className="mr-2 inline h-5 w-5"/>{status.includes('already been sent')?'An active OTP is already available by '+(channel==='sms'?'SMS':'email')+' at ':'Your OTP has been sent by '+(channel==='sms'?'SMS':'email')+' to '}<strong>{destination|| (channel==='sms'?maskedPhone:maskedEmail)}</strong>.<p className="mt-1 text-xs">The code expires in approximately {Math.ceil(otpExpiresInSeconds/60)} minute(s) and allows up to five attempts. Do not request another code while this one is still valid. Do not request another code while this one is still valid.</p></div>
    <div className="space-y-2"><Label htmlFor="recovery-otp">Six-digit verification code</Label><Input id="recovery-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} required className="h-14 text-center text-2xl font-black tracking-[.4em]"/></div>
    <Button type="submit" disabled={loading||otp.length!==6} className="h-12 w-full bg-cyan-800">{loading?'Validating OTP…':'Validate OTP'}</Button>
    <button type="button" disabled={loading} onClick={()=>setStage('channel')} className="w-full text-sm font-bold text-cyan-800">Choose another delivery method</button>
   </form>}

   {stage==='password'&&<form onSubmit={complete} className="space-y-5">
    <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 className="mr-2 inline h-5 w-5"/>{new URLSearchParams(window.location.search).has('token')?'Secure email link validated. You may now set a new password.':'OTP validated successfully. You may now set a new password.'}</p>
    <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={6} maxLength={200} value={password} onChange={e=>setPassword(e.target.value)} required className="h-12"/><p className="text-xs text-slate-500">Use at least three character types: uppercase, lowercase, number and symbol.</p><p className={strong?'text-xs font-bold text-emerald-700':'text-xs text-slate-500'}>{password?(strong?'Password strength accepted ✓':'Use at least three character types.'):'Password strength is checked as you type.'}</p></div>
    <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" minLength={6} maxLength={200} value={confirm} onChange={e=>setConfirm(e.target.value)} required className="h-12"/></div>
    <Button type="submit" disabled={loading||!strong||password!==confirm} className="h-12 w-full bg-cyan-800"><KeyRound className="mr-2 h-4 w-4"/>{loading?'Securing account…':'Save new password'}</Button>
   </form>}

   {stage==='expired'&&<div className="space-y-5 text-center"><ShieldCheck className="mx-auto h-16 w-16 text-amber-700"/><h2 className="text-xl font-black">This password reset link has expired.</h2><p className="text-sm text-slate-600">For your security, reset links are valid for only 10 minutes and can be used once. Request a new link to continue.</p><Button onClick={()=>{window.history.replaceState({},'', '/student-recovery');setStage('email');setEmail('');setStatus('Enter your registered student email address to request a new reset link.');}} className="h-12 w-full bg-cyan-800">Request a new reset link</Button></div>}
   {stage==='complete'&&<div className="space-y-5 text-center"><CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600"/><h2 className="text-xl font-black">Your student password has been reset.</h2><p className="text-sm text-slate-600">Your student profile, enrolments, academic records and payment history remain unchanged. Sign in using your new password.</p><Button onClick={()=>navigate('/login',{replace:true})} className="h-12 w-full bg-cyan-800">Return to student login</Button></div>}

   {status&&<p role="status" className="mt-5 rounded-xl border bg-slate-50 p-3 text-sm text-slate-700">{status}</p>}
   {stage!=='complete'&&<Link to="/login" className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-cyan-800"><ArrowLeft className="h-4 w-4"/>Back to portal login</Link>}
  </div>
 </section></main>;
}
