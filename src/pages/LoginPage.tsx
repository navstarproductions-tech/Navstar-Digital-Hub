import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, ShieldCheck, Eye, EyeOff, GraduationCap, UserRoundCheck, Fingerprint, LoaderCircle, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readApiResponse } from '@/lib/api';

const staffRoles = ['admin', 'tutor', 'admissions', 'principal', 'finance'];
const allowedRoles = ['student', ...staffRoles];
type StaffPreview = { name: string; role: string; department: string; jobTitle: string; emailMasked?: string; phoneMasked?: string; hasEmail?: boolean; hasPhone?: boolean; profilePicture?: string; photoUrl?: string; avatarUrl?: string };
const decodePasskeyBytes=(value:string)=>{const s=value.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,ch=>ch.charCodeAt(0));};
const encodePasskeyBytes=(value:ArrayBuffer)=>{const bytes=new Uint8Array(value);let raw='';for(const byte of bytes)raw+=String.fromCharCode(byte);return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
const loginBackgrounds: Record<string, string> = {
  student: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=85',
  admin: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=85',
  tutor: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1400&q=85',
  admissions: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=85',
  principal: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1400&q=85',
  finance: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1400&q=85',
};


export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedRole = searchParams.get('role') ?? 'student';
  const role = allowedRoles.includes(requestedRole) ? requestedRole : 'student';
  const isStaff = staffRoles.includes(role);
  const roleLabel = role === 'admin' ? 'Admin' : role.charAt(0).toUpperCase() + role.slice(1);
  const requestedReturnTo = searchParams.get('returnTo') || '';
  const safeReturnTo = requestedReturnTo.startsWith('/') && !requestedReturnTo.startsWith('//') ? requestedReturnTo : '';
  const destination = (fallback: string) => safeReturnTo || fallback;
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [studentLoginMode, setStudentLoginMode] = useState<'password' | 'otp'>('password');
  const [studentIdentifier, setStudentIdentifier] = useState('');
  const [studentOtp, setStudentOtp] = useState('');
  const [studentOtpSent, setStudentOtpSent] = useState(false);
  const [studentOtpChannel, setStudentOtpChannel] = useState<'email' | 'sms' | ''>('');
  const [studentOtpDestination, setStudentOtpDestination] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffNationalId, setStaffNationalId] = useState('');
  const [staffPreview, setStaffPreview] = useState<StaffPreview | null>(null);
  const [useEmailLogin, setUseEmailLogin] = useState(false);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'found' | 'notFound'>('idle');
  const [celebrating, setCelebrating] = useState(false);
  const [brandingSettings, setBrandingSettings] = useState<Record<string,string>>({});
  useEffect(() => { let live=true; fetch('/api/public-branding',{cache:'no-store'}).then(async response=>{if(!response.ok)return;const data=await response.json();if(live)setBrandingSettings(data.branding||{});}).catch(()=>{});return()=>{live=false}; },[]);
  const gateBackground = role==='admin' ? (brandingSettings.adminGateBackgroundUrl||brandingSettings.loginBackgroundUrl) : role==='student' ? (brandingSettings.studentGateBackgroundUrl||brandingSettings.loginBackgroundUrl) : role==='tutor' ? (brandingSettings.tutorGateBackgroundUrl||brandingSettings.staffGateBackgroundUrl||brandingSettings.loginBackgroundUrl) : (brandingSettings.staffGateBackgroundUrl||brandingSettings.loginBackgroundUrl);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me').then(async response => {
      if (!response.ok) return;
      const result = await response.json() as { user?: { role?: string; mustChangePassword?: boolean } };
      const signedInRole = result.user?.role;
      if (signedInRole) { try { localStorage.setItem('navstar:lastRole', signedInRole); } catch { /* Optional routing preference only. */ } }
      if (!active || !signedInRole || !allowedRoles.includes(signedInRole)) return;
      const fallback = result.user?.mustChangePassword ? '/change-password' : signedInRole === 'admin' ? '/admin' : signedInRole === 'student' ? '/student-portal' : `/portals/${signedInRole}`;
      navigate(result.user?.mustChangePassword ? fallback : destination(fallback), { replace: true });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [navigate]);

  const signInStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'student', email: formData.get('email'), password: formData.get('password') }),
      });
      const result = await readApiResponse<{ error?: string; user?: { role: string; mustChangePassword: boolean } }>(response);
      if (!response.ok || !result.user) throw new Error(result.error ?? 'Sign-in could not be completed. Check your details or contact Navstar.');
      try { localStorage.setItem('navstar:lastRole', result.user.role); } catch { /* Optional routing preference only. */ }
      navigate(result.user.mustChangePassword ? '/change-password' : destination('/student-portal'), { replace: true });
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Sign-in could not be completed.'); }
    finally { setLoading(false); }
  };

  const requestStudentOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/auth/student-otp/request', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ identifier:studentIdentifier }) });
      const result = await readApiResponse<{error?:string;sent?:boolean;channel?:'email'|'sms';destination?:string;message?:string}>(response);
      if (!response.ok || !result.sent) throw new Error(result.error || 'We could not send your verification code.');
      setStudentOtpChannel(result.channel || '');
      setStudentOtpDestination(result.destination || '');
      setStudentOtpSent(true);
      setStudentOtp('');
      setStatus(result.message || 'Verification code sent.');
    } catch(error) { setStatus(error instanceof Error ? error.message : 'OTP request failed.'); }
    finally { setLoading(false); }
  };

  const verifyStudentOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/auth/student-otp/verify', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ identifier:studentIdentifier, code:studentOtp }) });
      const result = await readApiResponse<{error?:string;user?:{id:string;role:string;mustChangePassword:boolean}}>(response);
      if (!response.ok || !result.user) throw new Error(result.error || 'The verification code could not be validated.');
      try { localStorage.setItem('navstar:lastRole', 'student'); } catch { /* Optional routing preference only. */ }
      navigate(result.user.mustChangePassword ? '/change-password' : destination('/student-portal'), { replace:true });
    } catch(error) { setStatus(error instanceof Error ? error.message : 'OTP verification failed.'); }
    finally { setLoading(false); }
  };

  const signInWithEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, email: formData.get('email'), password: formData.get('password') }) });
      const result = await readApiResponse<{ error?: string; user?: { role: string; mustChangePassword: boolean } }>(response);
      if (!result.user) throw new Error(result.error || 'Sign-in could not be completed.');
      try { localStorage.setItem('navstar:lastRole', result.user.role); } catch { /* Optional routing preference only. */ }
      const fallback = result.user.role === 'admin' ? '/admin' : result.user.role === 'student' ? '/student-portal' : `/portals/${result.user.role}`;
      navigate(result.user.mustChangePassword ? '/change-password' : destination(fallback), { replace: true });
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Sign-in could not be completed.'); }
    finally { setLoading(false); }
  };

  const signInWithPasskey = async (emailValue:string) => {
    const email=emailValue.trim().toLowerCase();
    if(!email.includes('@')){setStatus('Enter your registered email address first.');return;}
    setLoading(true);setStatus('');
    try{
      if(!window.PublicKeyCredential||!navigator.credentials)throw new Error('This browser does not support passkeys. Use your password or a supported device.');
      const optionsResponse=await fetch('/api/auth/passkey/options',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'authenticate',email})});
      const optionsData=await optionsResponse.json();if(!optionsResponse.ok)throw new Error(optionsData.error||'Passkey sign-in could not start.');
      const publicKey=optionsData.options;
      publicKey.challenge=decodePasskeyBytes(publicKey.challenge);
      publicKey.allowCredentials=(publicKey.allowCredentials||[]).map((item:any)=>({...item,id:decodePasskeyBytes(item.id)}));
      const credential=await navigator.credentials.get({publicKey}) as PublicKeyCredential|null;
      if(!credential)throw new Error('Passkey sign-in was cancelled.');
      const response=credential.response as AuthenticatorAssertionResponse;
      const verifyResponse=await fetch('/api/auth/passkey/verify',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'authenticate',challengeId:optionsData.challengeId,credential:{id:credential.id,rawId:encodePasskeyBytes(credential.rawId),response:{clientDataJSON:encodePasskeyBytes(response.clientDataJSON),authenticatorData:encodePasskeyBytes(response.authenticatorData),signature:encodePasskeyBytes(response.signature),userHandle:response.userHandle?encodePasskeyBytes(response.userHandle):null}}})});
      const result=await verifyResponse.json();if(!verifyResponse.ok||!result.user)throw new Error(result.error||'Passkey could not be verified.');
      try{localStorage.setItem('navstar:lastRole',result.user.role);}catch{/* Optional routing preference only. */}
      const fallback=result.user.mustChangePassword?'/change-password':result.user.role==='admin'?'/admin':result.user.role==='student'?'/student-portal':`/portals/${result.user.role}`;
      navigate(result.user.mustChangePassword?fallback:destination(fallback),{replace:true});
    }catch(error){setStatus(error instanceof Error?error.message:'Passkey sign-in failed.');}
    finally{setLoading(false);}
  };

  const lookupStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true); setStatus(''); setStaffPreview(null); setScanState('scanning');
    try {
      const response = await fetch('/api/auth/staff-login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'lookup', role, staffId }),
      });
      const result = await readApiResponse<{ error?: string; matched?: boolean; staff?: StaffPreview }>(response);
      if (!response.ok || !result.staff) throw new Error(result.error ?? 'Staff record could not be verified.');
      setStaffPreview(result.staff); setScanState('found');
    } catch (error) { setScanState('notFound'); setStatus(error instanceof Error ? error.message : 'Staff record could not be verified.'); }
    finally { setLoading(false); }
  };

  const verifyStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!staffPreview) return;
    setLoading(true); setStatus(''); setScanState('scanning');
    try {
      const response = await fetch('/api/auth/staff-login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'verify',role,staffId,nationalId:staffNationalId}) });
      const result = await readApiResponse<{error?:string;user?:{role:string;mustChangePassword:boolean}}>(response);
      if (!response.ok || !result.user) throw new Error(result.error || 'National ID verification could not be completed.');
      const fallback=result.user.role==='admin'?'/admin':`/portals/${result.user.role}`;
      if (result.user.mustChangePassword) { navigate('/change-password',{replace:true}); return; }
      setScanState('found');
      setCelebrating(true);
      window.setTimeout(() => navigate(destination(fallback),{replace:true}), 2600);
    } catch(error) { setScanState('notFound'); setStatus(error instanceof Error?error.message:'Identity verification failed.'); }
    finally { setLoading(false); }
  };

  if (role === 'admin') {
    return (
      <main className="relative isolate min-h-screen overflow-hidden bg-[#031331] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_12%_12%,rgba(18,116,235,.25),transparent_45%),radial-gradient(ellipse_at_92%_82%,rgba(0,255,120,.18),transparent_40%)]" />
        <div className="absolute inset-0" style={{backgroundImage:gateBackground ? 'url(' + gateBackground + ')' : 'url(/navstar-admin-hero.webp)',backgroundSize:'cover',backgroundPosition:'center'}} />
        <div className="absolute inset-0 bg-[#03112b]/[0.12]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-[34rem] w-[34rem] opacity-80" style={{background:'repeating-conic-gradient(from 205deg at 0% 0%, transparent 0deg 8deg, rgba(30,144,255,.18) 8deg 10deg, transparent 10deg 17deg)',maskImage:'radial-gradient(circle at 0% 0%,black,transparent 72%)'}}/>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-[34rem] w-[34rem] opacity-70" style={{background:'repeating-conic-gradient(from 25deg at 100% 100%, transparent 0deg 8deg, rgba(0,195,255,.2) 8deg 10deg, transparent 10deg 17deg)',maskImage:'radial-gradient(circle at 100% 100%,black,transparent 72%)'}}/>
        {celebrating && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#03112b]/95 px-4 backdrop-blur-xl"><style>{'@keyframes navstar-petal{0%{transform:translateY(-12vh) rotate(0);opacity:0}15%{opacity:.9}100%{transform:translateY(110vh) rotate(420deg);opacity:0}}@keyframes navstar-pop{0%{opacity:0;transform:translateY(20px) scale(.8)}65%{opacity:1;transform:translateY(-3px) scale(1.04)}100%{opacity:1;transform:translateY(0) scale(1)}}'}</style><div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(31,128,232,.3),transparent_52%),radial-gradient(circle_at_80%_80%,rgba(234,179,8,.18),transparent_38%)]"/><div className="pointer-events-none absolute inset-0"><span className="absolute left-[8%] text-3xl" style={{animation:'navstar-petal 4s 0s linear infinite'}}>🌸</span><span className="absolute left-[20%] text-4xl" style={{animation:'navstar-petal 4.8s .5s linear infinite'}}>🌺</span><span className="absolute left-[38%] text-3xl" style={{animation:'navstar-petal 3.9s .8s linear infinite'}}>✿</span><span className="absolute left-[55%] text-4xl" style={{animation:'navstar-petal 5s .2s linear infinite'}}>❀</span><span className="absolute left-[72%] text-3xl" style={{animation:'navstar-petal 4.2s .6s linear infinite'}}>🌼</span><span className="absolute left-[88%] text-4xl" style={{animation:'navstar-petal 4.7s 1s linear infinite'}}>🌸</span></div><div className="relative z-10 w-full max-w-lg rounded-[2rem] border border-amber-200/40 bg-gradient-to-br from-[#092b58]/95 via-[#061b3b]/95 to-[#04122c]/95 p-7 text-center shadow-[0_0_90px_rgba(34,211,238,.2)]" style={{animation:'navstar-pop .75s cubic-bezier(.2,.8,.2,1) both'}}><div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-amber-300/80 bg-slate-900 p-1 shadow-[0_0_35px_rgba(251,191,36,.25)]">{staffPreview?.profilePicture?<img src={staffPreview.profilePicture} alt={staffPreview.name+" staff profile"} className="h-full w-full rounded-full object-cover"/>:<span className="text-2xl font-black text-amber-200">{(staffPreview?.name||'AD').split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>}</div><p className="text-[10px] font-black uppercase tracking-[.28em] text-cyan-200">Identity verified · Secure access</p><h2 className="mt-3 text-2xl font-black leading-tight text-white sm:text-3xl">Smart Systems.<br/><span className="text-amber-300">— Better Solutions. —</span><br/><span className="text-cyan-200">Greater Impact.</span></h2><p className="mt-4 text-lg font-bold text-white">Welcome, ${staffPreview?.name?.split(' ')[0]||'Administrator'}!</p><p className="mt-2 text-xs font-semibold text-blue-100">Opening your dashboard securely…</p><div className="mx-auto mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-white/10"><div className="h-full w-full animate-pulse rounded-full bg-gradient-to-r from-cyan-300 via-blue-400 to-amber-300"/></div><div className="mt-4 text-[10px] font-extrabold uppercase tracking-[.2em] text-amber-200">NAVSTAR DIGITAL HUB · HOME OF TECHNOCRATS</div></div></div>}
        <div className="relative z-10 mx-auto flex min-h-screen max-w-[1240px] flex-col">
          <div className="flex flex-1 flex-col justify-center px-3 pb-5 pt-32 sm:px-7 sm:pb-8 sm:pt-40">
            <header className="pointer-events-none fixed left-0 right-0 top-0 z-30 flex items-start justify-between gap-4 px-3 pt-3 drop-shadow-[0_5px_22px_rgba(0,0,0,.9)] sm:px-7 sm:pt-5 lg:px-10"><div className="absolute left-1/2 top-3 -translate-x-1/2 text-center text-[9px] font-black uppercase tracking-[.14em] text-white/90 sm:top-4 sm:text-sm sm:tracking-[.24em]">Smart Systems. <span className="text-cyan-200">— Better Solutions. —</span> <span className="text-amber-200">Greater Impact.</span></div>
              <div className="max-w-[38%] text-right text-xs font-bold leading-relaxed text-white sm:text-base lg:text-lg">
                <p className="text-cyan-100">Build with purpose.</p><p>Lead with knowledge.</p><p className="text-yellow-200">Create the future.</p>
              </div>
            </header>
            <section className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-[1.6rem] border border-cyan-200/80 bg-gradient-to-br from-[#061d3b]/95 via-[#04152f]/95 to-[#020d22]/95 shadow-[0_32px_100px_rgba(0,0,0,.72),0_0_0_1px_rgba(255,255,255,.16),0_0_45px_rgba(0,190,255,.22)] backdrop-blur-2xl md:grid-cols-2">
              <aside className={`relative flex min-h-0 flex-col justify-between overflow-hidden border-b border-cyan-200/40 bg-[radial-gradient(circle_at_15%_10%,rgba(34,211,238,.24),transparent_38%),linear-gradient(145deg,rgba(7,67,119,.98),rgba(4,31,65,.98)_58%,rgba(2,17,40,.99))] p-6 sm:p-9 md:border-b-0 md:border-r md:border-cyan-200/40 ${staffPreview ? "md:order-2" : "md:order-1"}` }>
                <div className="pointer-events-none absolute -right-16 top-10 h-56 w-56 rounded-full bg-cyan-400/20 blur-3xl"/>
                {!staffPreview ? (
                  <div className="relative z-10 flex flex-1 flex-col justify-center">
                    <img src="/Navstar_Official_Logo.jpg" alt="Navstar Digital Hub official logo" className="mb-7 h-20 w-60 object-contain object-left drop-shadow-xl"/>
                    <p className="text-xs font-black uppercase tracking-[.3em] text-cyan-200">NAVSTAR ADMIN CONTROL</p>
                    <h1 className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">Smart Systems.<br/><span className="text-yellow-300">Better Solutions.</span><br/>Greater Impact.</h1>
                    <p className="mt-4 max-w-sm text-sm leading-6 text-blue-100">Secure access to your administrator workspace.</p>
                  </div>
                ) : (
                  <div className="relative z-10 flex flex-1 items-center justify-center gap-4 py-5 text-left sm:gap-5">
                    <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-amber-300 bg-slate-900 p-1 shadow-[0_0_42px_rgba(251,191,36,.24)] sm:h-36 sm:w-36">
                      {staffPreview.profilePicture ? <img src={staffPreview.profilePicture} alt={staffPreview.name+" staff profile"} className="h-full w-full rounded-full object-cover"/> : <span className="text-4xl font-black text-amber-200">{staffPreview.name.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-xl font-black text-white sm:text-2xl">{staffPreview.name}</p>
                      <p className="mt-2 text-xs font-bold uppercase tracking-[.16em] text-amber-200">{staffPreview.jobTitle || roleLabel+" account"}</p>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-cyan-100">{roleLabel} · {staffPreview.department || 'Department not recorded'}</p>
                      <div className="mt-3 border-t border-cyan-200/25 pt-2"><p className="text-[10px] font-black uppercase tracking-wider text-cyan-200">Secured email</p><p className="mt-1 break-all text-xs text-blue-100">{staffPreview.emailMasked || 'Not registered'}</p></div>
                    </div>
                  </div>
                )}
              </aside>
              <section className={`relative flex flex-col justify-center bg-[radial-gradient(circle_at_100%_0%,rgba(14,165,233,.13),transparent_34%)] p-5 sm:p-8 ${staffPreview ? "md:order-1" : "md:order-2"}`}>
                <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-cyan-400 via-blue-500 to-yellow-400"/>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div><p className="text-[11px] font-black uppercase tracking-[.24em] text-cyan-300">SECURE SIGN IN</p><h2 className="mt-1 text-xl font-black text-white sm:text-2xl">{staffPreview?'Welcome Back!':'Admin Login'}</h2><p className="mt-1 text-sm text-blue-100">Admin Portal — access your dashboard and manage the system.</p></div>
                  <div className="rounded-2xl border border-cyan-300/30 bg-cyan-300/10 p-3"><ShieldCheck className="h-8 w-8 text-yellow-300"/></div>
                </div>
                
                {!staffPreview ? (
                  <form onSubmit={lookupStaff} className="space-y-4">
                    <div className="text-sm text-blue-100">Enter your registered access credential to validate your account.</div>
                    <div className="space-y-2"><Label htmlFor="staffId" className="font-bold text-blue-100">Validate</Label><Input id="staffId" value={staffId} onChange={event=>{setStaffId(event.target.value.toUpperCase());setScanState('idle');setStatus('');}} autoComplete="username" placeholder="Enter your registered access credential" required className="h-12 rounded-xl border-blue-300/50 bg-white text-base font-semibold text-blue-950 placeholder:text-slate-400 focus-visible:ring-blue-500"/></div>
                    {scanState !== 'idle' && <div className={`rounded-xl border p-3 text-sm ${scanState==='found'?'border-green-300 bg-green-50 text-green-800':scanState==='notFound'?'border-red-300 bg-red-50 text-red-800':'border-blue-200 bg-blue-50 text-blue-800'}`} role="status"><div className="flex items-center gap-2">{scanState==='scanning'?<><Fingerprint className="h-5 w-5 animate-pulse"/><span className="font-semibold">Scanning secure staff records…</span></>:scanState==='found'?<><ShieldCheck className="h-5 w-5 text-green-600"/><span className="font-bold">ACCOUNT FOUND ✓</span></>:<><span className="text-lg font-black text-red-600">✕</span><span className="font-bold">ACCOUNT NOT FOUND</span></>}</div>{scanState==='scanning'&&<div className="mt-2 h-1 overflow-hidden rounded-full bg-blue-200"><div className="h-full w-1/3 animate-pulse rounded-full bg-blue-600"/></div>}</div>}
                    <Button type="submit" disabled={loading||!staffId.trim()} className="h-12 w-full rounded-xl bg-gradient-to-r from-yellow-300 via-yellow-400 to-amber-500 text-base font-extrabold text-[#06142c] shadow-lg shadow-yellow-500/20 hover:brightness-110">{loading?<><LoaderCircle className="mr-2 h-4 w-4 animate-spin"/>Scanning & validating…</>:'Validate'}</Button>
                  </form>
                ) : (
                  <form onSubmit={verifyStaff} className="space-y-4">
                    <div className="space-y-2"><Label htmlFor="staff-national-id" className="font-bold text-blue-100">National ID Number</Label><div className="relative overflow-hidden rounded-xl"><Input id="staff-national-id" inputMode="numeric" autoComplete="off" maxLength={12} value={staffNationalId} onChange={event=>{setStaffNationalId(event.target.value.replace(/\D/g,'').slice(0,12));setScanState('idle');setStatus('');}} placeholder="Enter your registered National ID" required className="h-12 rounded-xl border-blue-300/50 bg-white text-base font-semibold text-blue-950 placeholder:text-slate-400"/>{scanState==='scanning'&&<><style>{'@keyframes navstar-green-scan{0%{transform:translateX(110%);opacity:0}12%{opacity:1}88%{opacity:1}100%{transform:translateX(-110%);opacity:0}}'}</style><div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-transparent via-green-300/65 to-transparent blur-[2px]" style={{animation:'navstar-green-scan 1.05s linear infinite'}}/><div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-1/3 border-l-2 border-green-300/90 bg-green-400/10 shadow-[0_0_22px_rgba(34,197,94,.9)]" style={{animation:'navstar-green-scan 1.05s linear infinite'}}/></>}</div>{scanState==='scanning'&&<p className="text-xs font-semibold text-green-300">Green scan active · validating against your secured staff record…</p>}</div>
                    <Button type="submit" disabled={loading||staffNationalId.length<6} className="h-12 w-full rounded-xl bg-gradient-to-r from-green-600 via-green-500 to-blue-700 text-sm font-extrabold text-white shadow-lg">{loading?'Verifying…':'Log in'}</Button>
                    <div className="grid grid-cols-2 gap-3">
                      <button type="button" onClick={()=>navigate('/')} className="flex min-h-11 min-w-0 items-center justify-center rounded-xl border border-cyan-300/45 bg-[#0b2b4b]/75 px-3 py-2 text-sm font-bold text-cyan-100 shadow-md transition hover:border-amber-300/70 hover:bg-[#123b60] hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">← Back</button>
                      <button type="button" onClick={()=>{setStaffPreview(null);setStaffNationalId('');setStaffId('');setStatus('');setScanState('idle');setCelebrating(false);}} className="flex min-h-11 min-w-0 items-center justify-center rounded-xl border border-cyan-300/45 bg-[#0b2b4b]/75 px-3 py-2 text-sm font-bold text-cyan-100 shadow-md transition hover:border-amber-300/70 hover:bg-[#123b60] hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">Different Staff ID</button>
                    </div>
                  </form>
                )}
                {status&&<div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{status}</div>}
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-cyan-300/25 pt-3 text-[11px] font-semibold text-blue-100"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-green-300"/>Your security is our priority</span><span>•</span><span>Powered by NAVSTAR DIGITAL HUB</span></div>
              </section>
              <div className="col-span-full order-last grid grid-cols-2 border-t border-cyan-300/30 bg-[#03122c]/80 text-center sm:grid-cols-5">
                { [{icon:"🎓",label:"E-Learning"},{icon:"♟",label:"Student & Tutor Portals"},{icon:"▥",label:"Analytics"},{icon:"☁",label:"Cloud Services"},{icon:"⛨",label:"Secure & Reliable"}].map((item,i)=><div key={item.label} className={`flex items-center justify-center gap-2 px-2 py-2.5 text-[10px] font-bold text-blue-100 ${i>0?"border-l border-cyan-300/20":""} ${i>=2?"border-t border-cyan-300/20 sm:border-t-0":""}`}><span className="text-sm text-yellow-300">{item.icon}</span><span>{item.label}</span></div>)}
              </div>
            </section>
          </div>
          <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-green-500/30 bg-[#02102b]/90 px-4 py-3 text-[10px] text-white sm:text-xs">
            <span className="font-semibold text-yellow-300">NAVSTAR DIGITAL HUB</span>
            <span className="text-blue-100">Admin Control Centre · System Management · Secure Access</span>
            <a href="https://navstardigitalhub.co.ke" target="_blank" rel="noreferrer" className="text-cyan-200 hover:text-yellow-300">navstardigitalhub.co.ke</a>
            <span className="text-blue-100">Home of Technocrats</span>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#071326] px-3 py-5 sm:px-5">
      <img src={gateBackground || loginBackgrounds[role] || loginBackgrounds.student} alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-65" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#061329]/65 via-[#071b38]/55 to-[#041024]/75" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_12%,rgba(20,120,230,.28),transparent_42%),radial-gradient(ellipse_at_90%_90%,rgba(4,190,210,.2),transparent_40%)]" />
      <div className="navstar-login-orbit relative mx-auto w-full max-w-5xl"><span className="navstar-login-bubble navstar-bubble-one" aria-hidden="true" /><span className="navstar-login-bubble navstar-bubble-two" aria-hidden="true" /><span className="navstar-login-bubble navstar-bubble-three" aria-hidden="true" /><span className="navstar-login-star navstar-star-one" aria-hidden="true">✦</span><span className="navstar-login-star navstar-star-two" aria-hidden="true">✧</span><span className="navstar-login-star navstar-star-three" aria-hidden="true">✦</span><span className="navstar-login-triangle navstar-triangle-one" aria-hidden="true" /><span className="navstar-login-triangle navstar-triangle-two" aria-hidden="true" /><div className="navstar-login-card relative z-10 grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-white/25 bg-[#101d31]/95 shadow-2xl shadow-black/50 backdrop-blur-md sm:grid-cols-2">
        <aside className={`relative order-1 flex min-h-[210px] flex-col justify-between overflow-hidden bg-[#071b40] p-5 text-white sm:min-h-[360px] sm:p-6 ${staffPreview ? 'sm:order-2' : 'sm:order-1'}`}>
          <img src={gateBackground || loginBackgrounds[role] || loginBackgrounds.student} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-75" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#061127]/55 via-[#0a2a55]/45 to-[#061127]/65" />
          <div className="relative z-10">
            <img src="/Navstar_Official_Logo.jpg" alt="Official Navstar Digital Hub logo" className="mb-3 h-14 w-28 object-contain object-left drop-shadow-lg" />
            <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-amber-300 drop-shadow">HOME OF TECHNOCRATS</p>
            <h2 className="mt-2 text-2xl font-black leading-tight drop-shadow-md sm:text-3xl">{roleLabel} Portal</h2>
            <p className="mt-2 max-w-sm text-xs leading-5 text-white drop-shadow-md sm:text-sm">Secure access to your Navstar {roleLabel.toLowerCase()} workspace.</p>
          </div>
          {staffPreview ? (
            <div className="relative z-10 mt-4 rounded-2xl border border-emerald-300/50 bg-slate-950/60 p-3 shadow-xl">
              <p className="mb-3 text-[10px] font-black uppercase tracking-[.18em] text-emerald-200">Staff account matched</p>
              <div className="flex items-center gap-3">
                {(staffPreview.profilePicture||staffPreview.photoUrl||staffPreview.avatarUrl) ? <img src={staffPreview.profilePicture||staffPreview.photoUrl||staffPreview.avatarUrl} alt="Staff profile" className="h-14 w-14 shrink-0 rounded-full border-2 border-emerald-300 object-cover"/> : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-emerald-300 bg-white text-lg font-black text-blue-950">{staffPreview.name.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase()}</div>}
                <div className="min-w-0"><p className="truncate text-base font-black text-white">{staffPreview.name}</p><p className="text-xs text-cyan-100">{staffPreview.jobTitle||roleLabel}</p><p className="text-xs text-blue-100">{staffPreview.department||roleLabel}</p></div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 mt-4 flex flex-wrap gap-2">
              <span className="rounded-lg border border-white/25 bg-slate-950/45 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow">Protected access</span>
              <span className="rounded-lg border border-white/25 bg-slate-950/45 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow">Navstar Digital Hub</span>
            </div>
          )}
        </aside>
        <section className={`order-2 min-w-0 bg-[#101d31] p-4 text-white sm:min-h-[360px] sm:p-5 ${staffPreview ? 'sm:order-1' : 'sm:order-2'}`}>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition hover:text-cyan-200"><ArrowLeft className="h-3.5 w-3.5" /> Back to Navstar</Link>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20 text-cyan-200"><LockKeyhole className="h-4 w-4" /></div>
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-cyan-200">Secure sign in</p><h1 className="text-lg font-extrabold tracking-tight text-white">Welcome back to {roleLabel} Portal</h1></div>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-300">Enter your details to access the selected portal.</p>
          {!isStaff ? (
            studentLoginMode === 'otp' ? (
              studentOtpSent ? (
                <form onSubmit={verifyStudentOtp} className="mt-4 space-y-3">
                  <div className="rounded-xl border border-cyan-300/25 bg-cyan-400/5 p-4 text-sm leading-6 text-slate-200">
                    <div className="font-bold text-cyan-100">Verify your student account</div>
                    <p className="mt-1 text-xs text-slate-300">Enter the six-digit code sent to your registered {studentOtpChannel === 'sms' ? 'phone number' : 'email address'}.</p>
                    {studentOtpChannel === 'sms' && <p className="mt-2 rounded-lg border border-emerald-300/25 bg-emerald-400/10 px-3 py-2 text-sm font-bold text-emerald-100">Secured phone number: {studentOtpDestination}</p>}
                    {studentOtpChannel === 'email' && <p className="mt-2 text-xs text-slate-300">Secured email address: {studentOtpDestination}</p>}
                    <p className="mt-1 text-[11px] text-slate-400">The code expires in 10 minutes and can only be used once.</p>
                  </div>
                  <div className="space-y-2"><Label htmlFor="student-otp" className="font-bold text-slate-200">One-time verification code</Label><Input id="student-otp" value={studentOtp} onChange={event=>setStudentOtp(event.target.value.replace(/\\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Enter 6-digit code" required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-center text-xl font-extrabold tracking-[.35em] text-white placeholder:text-slate-500" /></div>
                  <Button type="submit" disabled={loading||studentOtp.length!==6} className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? 'Validating code…' : 'Verify code & sign in'}</Button>
                  <button type="button" disabled={loading} onClick={()=>{setStudentOtpSent(false);setStudentOtp('');setStatus('');}} className="w-full text-xs font-semibold text-cyan-300 hover:text-white">Change email or phone number</button>
                  <button type="button" disabled={loading} onClick={()=>{setStudentOtp('');setStatus('');void fetch('/api/auth/student-otp/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier:studentIdentifier})}).then(async response=>{const result=await readApiResponse<{error?:string;sent?:boolean;channel?:'email'|'sms';destination?:string;message?:string}>(response);if(!response.ok||!result.sent)throw new Error(result.error||'Could not resend code.');setStudentOtpChannel(result.channel||'');setStudentOtpDestination(result.destination||'');setStatus('A new verification code has been sent.');}).catch(error=>setStatus(error instanceof Error?error.message:'Could not resend code.'));}} className="w-full text-xs font-semibold text-cyan-300 hover:text-white">Resend verification code</button>
                </form>
              ) : (
                <form onSubmit={requestStudentOtp} className="mt-4 space-y-3">
                  <div className="rounded-xl border border-cyan-300/15 bg-cyan-400/5 p-3 text-xs leading-5 text-slate-300">Enter the email address or mobile number registered on your student account. Navstar will send a one-time code to that verified contact.</div>
                  <div className="space-y-2"><Label htmlFor="student-identifier" className="font-bold text-slate-200">Registered email or phone number</Label><Input id="student-identifier" value={studentIdentifier} onChange={event=>setStudentIdentifier(event.target.value)} autoComplete="username" placeholder="Email or 07XX XXX XXX" required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
                  <Button type="submit" disabled={loading||!studentIdentifier.trim()} className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? 'Sending verification code…' : 'Send OTP'}</Button>
                </form>
              )
            ) : (
              <form onSubmit={signInStudent} className="mt-4 space-y-3">
                <div className="space-y-2"><Label htmlFor="email" className="font-bold text-slate-200">Student email address</Label><Input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
                <div className="space-y-2"><Label htmlFor="password" className="font-bold text-slate-200">Password</Label><div className="relative"><Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] pr-12 text-white placeholder:text-slate-500" /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-cyan-300" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
                <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : 'Sign in to Student Portal'}</Button>
                <Button type="button" variant="outline" disabled={loading} onClick={event=>{const form=event.currentTarget.closest('form');const data=form?new FormData(form):null;void signInWithPasskey(String(data?.get('email')||''));}} className="h-11 w-full border-cyan-300/40 bg-white/5 font-bold text-cyan-100 hover:bg-white/10"><Fingerprint className="mr-2 h-4 w-4"/>Sign in with passkey</Button>
              </form>
            )
          ) : useEmailLogin ? (
            <form onSubmit={signInWithEmail} className="mt-3 space-y-3">
              <div className="space-y-2"><Label htmlFor="staff-email" className="font-bold text-slate-200">Registered email address</Label><Input id="staff-email" name="email" type="email" autoComplete="username" required placeholder="staff@example.com" className="h-10 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
              <div className="space-y-2"><Label htmlFor="staff-password" className="font-bold text-slate-200">Password</Label><Input id="staff-password" name="password" type="password" autoComplete="current-password" required placeholder="Enter your password" className="h-10 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
              <Button type="submit" disabled={loading} className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? 'Signing in…' : `Sign in to ${roleLabel} Portal`}</Button>
              <Button type="button" variant="outline" disabled={loading} onClick={event=>{const form=event.currentTarget.closest('form');const data=form?new FormData(form):null;void signInWithPasskey(String(data?.get('email')||''));}} className="h-10 w-full border-cyan-300/40 bg-white/5 font-bold text-cyan-100 hover:bg-white/10"><Fingerprint className="mr-2 h-4 w-4"/>Sign in with passkey</Button>
              <button type="button" onClick={() => { setUseEmailLogin(false); setStatus(''); }} className="w-full text-xs font-semibold text-cyan-300 hover:text-white">Use Staff ID and National ID verification instead</button>
            </form>
          ) : !staffPreview ? (
            <form onSubmit={lookupStaff} className="mt-4 space-y-3">
              <div className="rounded-xl border border-cyan-300/15 bg-cyan-400/5 p-4 text-sm leading-6 text-slate-300">Enter your official Staff ID. Navstar will validate the staff register, display your matched profile and masked contact details, then request your National ID.</div>
              <div className="space-y-2"><Label htmlFor="staffId" className="font-bold text-slate-200">Staff ID</Label><Input id="staffId" value={staffId} onChange={event => setStaffId(event.target.value.toUpperCase())} autoComplete="off" placeholder={role === 'admin' ? 'AD12345' : role === 'finance' ? 'FN12345' : role === 'principal' ? 'PR12345' : role === 'tutor' ? 'TU12345' : 'AM12345'} required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
              <Button type="submit" disabled={loading || !staffId.trim()} className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Searching staff register…</> : 'Validate Staff ID'}</Button>
              <button type="button" onClick={() => { setUseEmailLogin(true); setStatus(''); }} className="w-full text-xs font-semibold text-cyan-300 hover:text-white">Forgot Staff ID? Sign in using email and password</button>
            </form>
          ) : (
            <form onSubmit={verifyStaff} className="mt-4 space-y-3">
              <div className="rounded-xl border border-green-300/50 bg-green-950/40 p-3 text-sm text-green-50"><div className="flex items-center gap-2 font-bold text-green-200"><UserRoundCheck className="h-5 w-5"/>Staff account matched</div><p className="mt-2 text-xs leading-5 text-green-50">Confirm the matched profile and masked contact details, then enter your National ID.</p></div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-cyan-300/25 bg-white/5 p-3 text-xs"><b className="block text-cyan-100">Registered email</b><span className="mt-1 block text-slate-300">{staffPreview.emailMasked||'Not registered'}</span></div>
                <div className="rounded-xl border border-cyan-300/25 bg-white/5 p-3 text-xs"><b className="block text-cyan-100">Registered phone</b><span className="mt-1 block text-slate-300">{staffPreview.phoneMasked||'Not registered'}</span></div>
              </div>
              <div className="space-y-2"><Label htmlFor="staff-national-id" className="font-bold text-slate-200">National ID Number</Label><Input id="staff-national-id" inputMode="numeric" autoComplete="off" maxLength={12} value={staffNationalId} onChange={event=>setStaffNationalId(event.target.value.replace(/\D/g,'').slice(0,12))} placeholder="Enter your registered National ID" required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-base font-semibold text-white placeholder:text-slate-500"/></div>
              <Button type="submit" disabled={loading||staffNationalId.length<6} className="h-12 w-full rounded-xl bg-gradient-to-r from-green-600 via-green-500 to-blue-700 text-sm font-extrabold text-white shadow-lg">{loading?'Scanning & verifying…':'Log in'}</Button>
              <button type="button" onClick={()=>{setStaffPreview(null);setStaffNationalId('');setStatus('');setScanState('idle');setCelebrating(false);}} className="w-full text-sm font-semibold text-cyan-200 hover:text-yellow-300">Back · Use a different Staff ID</button>
            </form>
          )}
          {status && <div role="alert" className="mt-3 rounded-lg border border-rose-400/40 bg-rose-500/15 p-2.5 text-xs leading-5 text-rose-50">{status}</div>}
          {!isStaff && <button type="button" onClick={()=>{setStudentLoginMode(value=>value==='password'?'otp':'password');setStudentOtpSent(false);setStudentOtp('');setStudentIdentifier('');setStatus('');}} className="mt-3 w-full text-xs font-bold text-cyan-300 hover:text-white">{studentLoginMode==='password'?'Sign in using email or SMS OTP instead':'Use email and password instead'}</button>}
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-white/5 p-2.5 text-[11px] leading-4 text-slate-300"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{isStaff ? 'Your National ID is checked securely against the registered staff profile. Never share it.' : 'Student sign-in codes are sent only to the registered email address or mobile number. Never share your one-time code.'}</p>
          <Link to="/student-recovery" className="mt-4 inline-flex text-sm font-semibold text-cyan-300 hover:text-white">Forgot password? Recover using email or SMS OTP</Link>
          <p className="mt-4 text-center text-[10px] text-slate-400">© Navstar Digital Hub · HOME OF TECHNOCRATS</p>
        </section>
        </div>
      </div>
    </main>
  );
}
