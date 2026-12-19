import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, UserRoundCheck, Fingerprint, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readApiResponse } from '@/lib/api';
import { Base44PortalGate } from '@/components/auth/NavstarPortalGate';

const staffRoles = ['admin', 'tutor', 'admissions', 'principal', 'finance'];
const allowedRoles = ['student', ...staffRoles];
type StaffPreview = { name: string; role: string; department: string; jobTitle: string; emailMasked?: string; phoneMasked?: string; hasEmail?: boolean; hasPhone?: boolean; profilePicture?: string; photoUrl?: string; avatarUrl?: string };
const decodePasskeyBytes=(value:string)=>{const s=value.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,ch=>ch.charCodeAt(0));};
const encodePasskeyBytes=(value:ArrayBuffer)=>{const bytes=new Uint8Array(value);let raw='';for(const byte of bytes)raw+=String.fromCharCode(byte);return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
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
  const [staffId, setStaffId] = useState('');
  const [staffNationalId, setStaffNationalId] = useState('');
  const [staffPreview, setStaffPreview] = useState<StaffPreview | null>(null);
  const [, setScanState] = useState<'idle' | 'scanning' | 'found' | 'notFound'>('idle');
  const [, setCelebrating] = useState(false);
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

  return (
    <NavstarPortalGate role={role}>

                {!isStaff ? (
                  <form onSubmit={signInStudent} className="mt-3 space-y-2.5">
                    <div className="space-y-2"><Label htmlFor="email" className="font-bold text-slate-100">Admission number or email address</Label><Input id="email" name="email" type="text" autoComplete="username" placeholder="Admission number or you@example.com" required className="h-10 rounded-xl border-white/15 bg-[#071625] text-sm text-white placeholder:text-slate-500" /></div>
                    <div className="space-y-2"><Label htmlFor="password" className="font-bold text-slate-100">Password</Label><div className="relative"><Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required className="h-10 rounded-xl border-white/15 bg-[#071625] pr-12 text-sm text-white placeholder:text-slate-500" /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-cyan-300" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
                    <Button type="submit" disabled={loading} className="h-10 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-[#061a18] hover:from-emerald-300 hover:to-teal-400 text-sm font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : 'Sign in to Student Portal'}</Button>
                    <Button type="button" variant="outline" disabled={loading} onClick={event=>{const form=event.currentTarget.closest('form');const data=form?new FormData(form):null;void signInWithPasskey(String(data?.get('email')||''));}} className="h-11 w-full border-white/15 bg-white/[.04] font-bold text-slate-100 hover:bg-white/10"><Fingerprint className="mr-2 h-4 w-4"/>Sign in with passkey</Button>
                  </form>
                ) : !staffPreview ? (
                  <form onSubmit={lookupStaff} className="mt-3 space-y-2.5">
                    <div className="space-y-2"><Label htmlFor="staffId" className="font-bold text-slate-100">Staff ID</Label><Input id="staffId" value={staffId} onChange={event => setStaffId(event.target.value.toUpperCase())} autoComplete="off" placeholder={role === 'admin' ? 'AD12345' : role === 'finance' ? 'FN12345' : role === 'principal' ? 'PR12345' : role === 'tutor' ? 'TU12345' : 'AM12345'} required className="h-12 rounded-xl border-white/15 bg-[#071625] text-white placeholder:text-slate-500" /></div>
                    <Button type="submit" disabled={loading || !staffId.trim()} className="h-10 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-[#061a18] hover:from-emerald-300 hover:to-teal-400 font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Searching staff register…</> : 'Validate Staff ID'}</Button>
                  </form>
                ) : (
                  <form onSubmit={verifyStaff} className="mt-3 space-y-2.5">
                    <div className="rounded-xl border border-emerald-300/30 bg-emerald-400/[.08] p-3 text-sm text-emerald-50"><div className="flex items-center gap-2 font-bold text-emerald-200"><UserRoundCheck className="h-5 w-5"/>Staff account matched</div><p className="mt-2 text-xs leading-5 text-emerald-50">Confirm the matched profile and masked contact details, then enter your National ID.</p></div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs"><b className="block text-emerald-200">Registered email</b><span className="mt-1 block text-slate-300">{staffPreview.emailMasked||'Not registered'}</span></div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs"><b className="block text-emerald-200">Registered phone</b><span className="mt-1 block text-slate-300">{staffPreview.phoneMasked||'Not registered'}</span></div>
                    </div>
                    <div className="space-y-2"><Label htmlFor="staff-national-id" className="font-bold text-slate-100">National ID Number</Label><Input id="staff-national-id" inputMode="numeric" autoComplete="off" maxLength={12} value={staffNationalId} onChange={event=>setStaffNationalId(event.target.value.replace(/\D/g,'').slice(0,12))} placeholder="Enter your registered National ID" required className="h-10 rounded-xl border-white/15 bg-[#071625] text-sm font-semibold text-white placeholder:text-slate-500"/></div>
                    <Button type="submit" disabled={loading||staffNationalId.length<6} className="h-12 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-[#061a18] text-sm font-extrabold text-white shadow-lg">{loading?'Scanning & verifying…':'Log in'}</Button>
                    <button type="button" onClick={()=>{setStaffPreview(null);setStaffNationalId('');setStatus('');setScanState('idle');setCelebrating(false);}} className="w-full text-sm font-semibold text-emerald-200 hover:text-amber-200">Back · Use a different Staff ID</button>
                  </form>
                )}
                {status && <div role="alert" className="mt-3 rounded-lg border border-rose-300/30 bg-rose-400/10 p-2.5 text-xs leading-5 text-rose-50">{status}</div>}
                <Link to="/student-recovery" className="mt-3 inline-flex text-xs font-semibold text-cyan-200 hover:text-white">Forgot password? Recover using email or SMS OTP</Link>
    </NavstarPortalGate>
  );
}