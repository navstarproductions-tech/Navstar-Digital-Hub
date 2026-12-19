import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, ShieldCheck, Eye, EyeOff, GraduationCap, UserRoundCheck, Fingerprint, LoaderCircle, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readApiResponse } from '@/lib/api';
import { Base44PortalGate } from '@/components/auth/Base44PortalGate';

const staffRoles = ['admin', 'tutor', 'admissions', 'principal', 'finance'];
const allowedRoles = ['student', ...staffRoles];
type StaffPreview = { name: string; role: string; department: string; jobTitle: string; emailMasked?: string; phoneMasked?: string; hasEmail?: boolean; hasPhone?: boolean; profilePicture?: string; photoUrl?: string; avatarUrl?: string };
const decodePasskeyBytes=(value:string)=>{const s=value.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,ch=>ch.charCodeAt(0));};
const encodePasskeyBytes=(value:ArrayBuffer)=>{const bytes=new Uint8Array(value);let raw='';for(const byte of bytes)raw+=String.fromCharCode(byte);return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
// Visual references are carried over from the original Base44 portal gates.
const loginBackgrounds: Record<string, string> = {
  student: 'https://media.base44.com/images/public/693621b68f6c4ba305ab4330/31fb2eb70_generated_image.png',
  admin: '/navstar-admin-hero.webp',
  tutor: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80',
  admissions: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80',
  principal: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80',
  finance: 'https://images.unsplash.com/photo-1516321165247-4aa89a48be28?w=1600&q=80',
};
const gateDetails: Record<string, { headline: string; description: string; tagline: string; features: string[] }> = {
  student: { headline: 'Your Learning Journey Starts Here', description: 'Courses, results, fees and support — everything you need for your training, in one place.', tagline: 'LEARN · GROW · SUCCEED', features: ['My Courses', 'Results & Certificates', 'Fee Payments', 'Assignments', 'Student Support'] },
  tutor: { headline: 'Teach. Inspire. Transform.', description: 'Your professional teaching workspace for classes, learning materials, assessments and student progress.', tagline: 'TEACH · INSPIRE · EMPOWER', features: ['My Classes', 'Learning Materials', 'Assessments', 'Student Progress', 'Messaging'] },
  finance: { headline: 'Financial Control Made Simple', description: 'Billing, payments, receipts and reports on one secure finance platform.', tagline: 'TRANSPARENT · ACCURATE · RELIABLE', features: ['Student Billing', 'Payments', 'Receipts', 'Financial Reports', 'Banking'] },
  admissions: { headline: 'Every Admission, Carefully Managed', description: 'Review applications, verify student records and manage admission processes securely.', tagline: 'VERIFY · ADMIT · SUPPORT', features: ['Applications', 'Student Records', 'Admission Decisions', 'Letters & Documents', 'Student Support'] },
  principal: { headline: 'Lead With Confidence', description: 'Institutional oversight, academic reports, approvals and governance.', tagline: 'VISION · LEADERSHIP · EXCELLENCE', features: ['Academic Reports', 'Staff Oversight', 'Approvals', 'Governance', 'Administration'] },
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
  const [staffId, setStaffId] = useState('');
  const [staffNationalId, setStaffNationalId] = useState('');
  const [staffPreview, setStaffPreview] = useState<StaffPreview | null>(null);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'found' | 'notFound'>('idle');
  const [celebrating, setCelebrating] = useState(false);
  const [brandingSettings, setBrandingSettings] = useState<Record<string,string>>({});
  useEffect(() => { let live=true; fetch('/api/public-branding',{cache:'no-store'}).then(async response=>{if(!response.ok)return;const data=await response.json();if(live)setBrandingSettings(data.branding||{});}).catch(()=>{});return()=>{live=false}; },[]);
  const gateBackground = role==='admin' ? (brandingSettings.adminGateBackgroundUrl || 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1600&q=80') : role==='student' ? (brandingSettings.studentGateBackgroundUrl || loginBackgrounds.student) : role==='tutor' ? (brandingSettings.tutorGateBackgroundUrl || loginBackgrounds.tutor) : role==='finance' ? (brandingSettings.financeGateBackgroundUrl || loginBackgrounds.finance) : role==='admissions' ? (brandingSettings.admissionsGateBackgroundUrl || loginBackgrounds.admissions) : (brandingSettings.principalGateBackgroundUrl || loginBackgrounds.principal);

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
    <Base44PortalGate role={role}>
              <section className="w-full min-w-0 text-white">
                <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition hover:text-cyan-200"><ArrowLeft className="h-3.5 w-3.5" /> Back to Navstar</Link>
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20 text-cyan-200"><LockKeyhole className="h-4 w-4" /></div>
                  <div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-cyan-200">Secure sign in</p><h1 className="text-lg font-extrabold tracking-tight text-white">Welcome back to {roleLabel} Portal</h1></div>
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-300">Enter your details to access the selected portal.</p>
                {!isStaff ? (
                  <form onSubmit={signInStudent} className="mt-3 space-y-2.5">
                    <div className="space-y-2"><Label htmlFor="email" className="font-bold text-slate-200">Admission number or email address</Label><Input id="email" name="email" type="text" autoComplete="username" placeholder="Admission number or you@example.com" required className="h-10 rounded-xl border-slate-600 bg-[#0b1425] text-sm text-white placeholder:text-slate-500" /></div>
                    <div className="space-y-2"><Label htmlFor="password" className="font-bold text-slate-200">Password</Label><div className="relative"><Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required className="h-10 rounded-xl border-slate-600 bg-[#0b1425] pr-12 text-sm text-white placeholder:text-slate-500" /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-cyan-300" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
                    <Button type="submit" disabled={loading} className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 text-sm font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : 'Sign in to Student Portal'}</Button>
                    <Button type="button" variant="outline" disabled={loading} onClick={event=>{const form=event.currentTarget.closest('form');const data=form?new FormData(form):null;void signInWithPasskey(String(data?.get('email')||''));}} className="h-11 w-full border-cyan-300/40 bg-white/5 font-bold text-cyan-100 hover:bg-white/10"><Fingerprint className="mr-2 h-4 w-4"/>Sign in with passkey</Button>
                  </form>
                ) : !staffPreview ? (
                  <form onSubmit={lookupStaff} className="mt-3 space-y-2.5">
                    <div className="rounded-xl border border-cyan-300/15 bg-cyan-400/5 p-4 text-sm leading-6 text-slate-300">Enter your official Staff ID. Navstar will validate the staff register, display your matched profile and masked contact details, then request your National ID.</div>
                    <div className="space-y-2"><Label htmlFor="staffId" className="font-bold text-slate-200">Staff ID</Label><Input id="staffId" value={staffId} onChange={event => setStaffId(event.target.value.toUpperCase())} autoComplete="off" placeholder={role === 'admin' ? 'AD12345' : role === 'finance' ? 'FN12345' : role === 'principal' ? 'PR12345' : role === 'tutor' ? 'TU12345' : 'AM12345'} required className="h-12 rounded-xl border-slate-600 bg-[#0b1425] text-white placeholder:text-slate-500" /></div>
                    <Button type="submit" disabled={loading || !staffId.trim()} className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 font-bold">{loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Searching staff register…</> : 'Validate Staff ID'}</Button>
                  </form>
                ) : (
                  <form onSubmit={verifyStaff} className="mt-3 space-y-2.5">
                    <div className="rounded-xl border border-green-300/50 bg-green-950/40 p-3 text-sm text-green-50"><div className="flex items-center gap-2 font-bold text-green-200"><UserRoundCheck className="h-5 w-5"/>Staff account matched</div><p className="mt-2 text-xs leading-5 text-green-50">Confirm the matched profile and masked contact details, then enter your National ID.</p></div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-cyan-300/25 bg-white/5 p-3 text-xs"><b className="block text-cyan-100">Registered email</b><span className="mt-1 block text-slate-300">{staffPreview.emailMasked||'Not registered'}</span></div>
                      <div className="rounded-xl border border-cyan-300/25 bg-white/5 p-3 text-xs"><b className="block text-cyan-100">Registered phone</b><span className="mt-1 block text-slate-300">{staffPreview.phoneMasked||'Not registered'}</span></div>
                    </div>
                    <div className="space-y-2"><Label htmlFor="staff-national-id" className="font-bold text-slate-200">National ID Number</Label><Input id="staff-national-id" inputMode="numeric" autoComplete="off" maxLength={12} value={staffNationalId} onChange={event=>setStaffNationalId(event.target.value.replace(/\D/g,'').slice(0,12))} placeholder="Enter your registered National ID" required className="h-10 rounded-xl border-slate-600 bg-[#0b1425] text-sm font-semibold text-white placeholder:text-slate-500"/></div>
                    <Button type="submit" disabled={loading||staffNationalId.length<6} className="h-12 w-full rounded-xl bg-gradient-to-r from-green-600 via-green-500 to-blue-700 text-sm font-extrabold text-white shadow-lg">{loading?'Scanning & verifying…':'Log in'}</Button>
                    <button type="button" onClick={()=>{setStaffPreview(null);setStaffNationalId('');setStatus('');setScanState('idle');setCelebrating(false);}} className="w-full text-sm font-semibold text-cyan-200 hover:text-yellow-300">Back · Use a different Staff ID</button>
                  </form>
                )}
                {status && <div role="alert" className="mt-3 rounded-lg border border-rose-400/40 bg-rose-500/15 p-2.5 text-xs leading-5 text-rose-50">{status}</div>}
                <p className="mt-3 flex items-start gap-2 rounded-lg bg-white/5 p-2.5 text-[11px] leading-4 text-slate-300"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{isStaff ? 'Your National ID is checked securely against the registered staff profile. Never share it.' : 'Student sign-in codes are sent only to the registered email address or mobile number. Never share your one-time code.'}</p>
                <Link to="/student-recovery" className="mt-4 inline-flex text-sm font-semibold text-cyan-300 hover:text-white">Forgot password? Recover using email or SMS OTP</Link>
                <p className="mt-3 text-center text-[10px] text-slate-400">© Navstar Digital Hub · Home of Technocrats</p>
              </section>
    </Base44PortalGate>
  );
}