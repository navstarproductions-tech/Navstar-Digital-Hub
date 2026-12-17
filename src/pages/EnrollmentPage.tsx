import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, XCircle } from 'lucide-react';
import { PaymentProcessingIndicator } from '@/components/PaymentProcessingIndicator';
import { mpesaFeedback } from '@/lib/mpesa-feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { INITIAL_COURSES } from '@/data/courses';
import { courseImageForTitle } from '@/data/course-images';
import type { Course } from '@/types';
import { GeographyPicker } from '@/components/GeographyPicker';

const steps = [
  { title: 'Identity & education', description: 'Identity document, education history and supporting certificates.' },
  { title: 'Personal information', description: 'Contact details, personal profile, parents and next of kin.' },
  { title: 'Location', description: 'Your county, sub-county, ward, division, location and sub-location.' },
  { title: 'Course selection', description: 'Confirm your programme, study mode and learning goals.' },
  { title: 'Institution & intake', description: 'Choose your preferred intake and campus details.' },
  { title: 'Referral', description: 'Tell us how you heard about Navstar Digital Hub.' },
  { title: 'Payment', description: 'Review the official fee and secure M-Pesa payment process.' },
  { title: 'Review & confirmation', description: 'Review your application and verify your email and phone.' }
];

export function EnrollmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [smsOtp, setSmsOtp] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [paymentError, setPaymentError] = useState(false);
  const [paymentAuthenticated, setPaymentAuthenticated] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [registrationId, setRegistrationId] = useState('');
  const [registrationReference, setRegistrationReference] = useState('');
  const [installments, setInstallments] = useState<Array<{label:string;amount:number;dueDate:string}>>([]);
  const [preferredIntake, setPreferredIntake] = useState('');
  const [geo, setGeo] = useState({county:'',subCounty:'',ward:'',division:'',location:'',subLocation:''});
  const [identityType, setIdentityType] = useState('national-id');
  const [identityNumber, setIdentityNumber] = useState('');
  const [identityPhone, setIdentityPhone] = useState('');
  const [identityStatus, setIdentityStatus] = useState('');
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityOtpOpen, setIdentityOtpOpen] = useState(false);
  const [identityEmailOtp, setIdentityEmailOtp] = useState('');
  const [identitySmsOtp, setIdentitySmsOtp] = useState('');
  const [identityCleared, setIdentityCleared] = useState(false);
  const [verifiedToken, setVerifiedToken] = useState('');
  const [prefill, setPrefill] = useState<Record<string,string>>({});
  const [existingCourses, setExistingCourses] = useState<Array<{courseId:string;title:string;status:string}>>([]);
  const [uploadingDocuments, setUploadingDocuments] = useState(false);
  const [identityDocumentKey, setIdentityDocumentKey] = useState('');
  const [passportPhotoKey, setPassportPhotoKey] = useState('');
  const [educationDocumentKeys, setEducationDocumentKeys] = useState<string[]>([]);
  const [documentNames, setDocumentNames] = useState<Record<string,string>>({});
  const [referralSource, setReferralSource] = useState('');
  const [referralDetail, setReferralDetail] = useState('');
  const [friendIsStudent, setFriendIsStudent] = useState('');
  const [campusName, setCampusName] = useState('');
  const [campusLocation, setCampusLocation] = useState('');
  const [reviewData, setReviewData] = useState<Record<string,string>>({});
  const [parentStatus, setParentStatus] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  useEffect(() => {
    if (prefill.educationLevel) setEducationLevel(prefill.educationLevel);
    if (prefill.parentsStatus) setParentStatus(prefill.parentsStatus);
    if (prefill.identityDocumentKey) setIdentityDocumentKey(prefill.identityDocumentKey);
    if (prefill.passportPhotoKey) setPassportPhotoKey(prefill.passportPhotoKey);
    if (prefill.educationDocumentKeys) { try { const parsed=JSON.parse(prefill.educationDocumentKeys); if(Array.isArray(parsed))setEducationDocumentKeys(parsed); } catch {} }
  }, [prefill]);

  useEffect(() => {
    let live = true;
    fetch('/api/intake', { cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(result => {
      if (live && result?.intake?.name && ['open','upcoming'].includes(result.intake.status)) setPreferredIntake(String(result.intake.name));
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const loadCourse = async () => {
      try {
        const response = await fetch('/api/courses');
        if (response.ok) {
          const result = await response.json() as { courses?: Course[] };
          const list=(result.courses||[]).map(item=>({...item,image:courseImageForTitle(item.title)||item.image}));
          if (active) setAvailableCourses(list);
          const found = list.find(item => item.id === id);
          if (found) { if (active) setCourse(found); return; }
        }
      } catch { /* The server remains the authority when the applicant submits. */ }
      const bundled = INITIAL_COURSES.find(item => item.id === id);
      if (bundled && active) {
        const fallback={ ...bundled, image: courseImageForTitle(bundled.title) || bundled.image };
        setCourse(fallback);
        setAvailableCourses(current=>current.some(item=>item.id===fallback.id)?current:[...current,fallback]);
      } else if (active) navigate('/courses', { replace: true });
    };
    void loadCourse();
    return () => { active = false; };
  }, [id, navigate]);

  const validateStep = () => {
    if (uploadingDocuments) { setStatus('Please wait for document uploads to finish.'); return false; }
    if (step === 0 && !identityDocumentKey) { setStatus('Upload your National ID, Maisha Card, passport or birth certificate before continuing.'); return false; }
    const panels = Array.from(document.querySelectorAll<HTMLElement>(`[data-wizard-step="${step}"]`));
    if (!panels.length) return false;
    for (const panel of panels) {
      const fields = Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea'));
      for (const field of fields) {
        if (field.disabled || field.type === 'hidden') continue;
        if (!field.checkValidity()) { field.reportValidity(); return false; }
      }
    }
    setStatus('');
    return true;
  };

  const uploadApplicationDocument = async (file: File | undefined, kind: 'identity'|'passport-photo'|'education') => {
    if (!file) return;
    setUploadingDocuments(true); setStatus('');
    try {
      const form = new FormData();
      form.append('file', file); form.append('kind', kind);
      const response = await fetch('/api/enrollments/documents', { method: 'POST', body: form });
      const result = await response.json() as { uploaded?:boolean; documentKey?:string; fileName?:string; error?:string };
      if (!response.ok || !result.uploaded || !result.documentKey) throw new Error(result.error || 'Document upload failed.');
      setDocumentNames(previous => ({ ...previous, [result.documentKey!]: result.fileName || file.name }));
      if (kind === 'identity') setIdentityDocumentKey(result.documentKey);
      if (kind === 'passport-photo') setPassportPhotoKey(result.documentKey);
      if (kind === 'education') setEducationDocumentKeys(previous => [...previous, result.documentKey!]);
      setStatus(file.name + ' uploaded securely.');
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : 'The document could not be uploaded.'); }
    finally { setUploadingDocuments(false); }
  };

  const requestOtp = async (formData: FormData) => {
    const response = await fetch('/api/enrollments/otp/request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(formData.get('email') || ''), phone: String(formData.get('phone') || '') })
    });
    const result = await response.json() as { sent?:boolean; message?:string; error?:string };
    if (!response.ok || !result.sent) throw new Error(result.error || 'Could not send your verification code.');
    setOtpOpen(true);
    setStatus(result.message || 'Verification code sent.');
  };

  const submitVerifiedApplication = async (token: string) => {
    const form = document.getElementById('navstar-application-form') as HTMLFormElement | null;
    if (!form || !course) return;
    const formData = new FormData(form);
    const phone = String(formData.get('phone') || '').replace(/[\s-]/g, '');
    const paymentPhone = String(formData.get('paymentPhone') || phone).replace(/[\s-]/g,'');
    const response = await fetch('/api/enrollments', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...Object.fromEntries(formData.entries()),
        fullName: String(formData.get('idNameAsPerDocument') || formData.get('fullName') || ''),
        personalFullName: String(formData.get('fullName') || ''),
        phone, courseId: course.id, courseTitle: course.title,
        verificationToken: token
      })
    });
    const result = await response.json() as { id?:string; reference?:string; amountDueNow?:number; installments?:Array<{label:string;amount:number;dueDate:string}>; error?:string };
    if (!response.ok || !result.id) throw new Error(result.error || 'Your application could not be saved.');
    setRegistrationId(result.id);
    setRegistrationReference(result.reference || result.id);
    setInstallments(result.installments || []);
    setPaymentAmount(Number(result.amountDueNow || 0));
    setPaymentMessage(`Initial payment required: KSh ${Number(result.amountDueNow || 0).toLocaleString('en-KE')}. Approve the M-Pesa prompt on your phone. Your application remains pending until the payment provider confirms the transaction.`);
    const paymentResponse = await fetch('/api/payments/stk-push', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ purpose:'enrollment', reference:result.id, phone:paymentPhone })
    });
    const payment = await paymentResponse.json() as {id?:string;message?:string;error?:string;authenticated?:boolean};
    if (!paymentResponse.ok || !payment.id) throw new Error(payment.error || 'Your application is saved, but the M-Pesa prompt could not start. You can retry the payment from Admissions.');
    setPaymentAuthenticated(Boolean(payment.authenticated));
    setStatus(payment.message || 'M-Pesa prompt sent. Complete payment on your phone.');
    let confirmed = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const check = await fetch(`/api/payments/stk-push?reference=${encodeURIComponent(payment.id)}`, { cache: 'no-store' });
      const checkData = await check.json() as {payment?:{status?:string;result_description?:string}};
      if (checkData.payment?.status === 'paid') { confirmed = true; break; }
      if (checkData.payment?.status === 'failed') throw new Error(mpesaFeedback(checkData.payment.result_description));
      if (attempt < 59) await new Promise(resolve => window.setTimeout(resolve, 1500));
    }
    if (confirmed) {
      setPaymentConfirmed(true);
      setPaymentError(false);
      setStatus(`Payment confirmed. Your application ${result.reference || result.id} has been received. Admissions will review it and send the decision to your verified contacts.`);
    } else {
      setStatus('The M-Pesa prompt was sent. We are still waiting for confirmation. Do not submit another application; check your phone or contact Navstar Admissions.');
    }
  };

  const verifyOtpAndPay = async () => {
    const form = document.getElementById('navstar-application-form') as HTMLFormElement | null;
    if (!form) return;
    const data = new FormData(form);
    setLoading(true); setStatus('');
    try {
      const response = await fetch('/api/enrollments/otp/verify', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ email:String(data.get('email') || ''), phone:String(data.get('phone') || ''), emailOtp, smsOtp })
      });
      const result = await response.json() as {verified?:boolean;verificationToken?:string;error?:string};
      if (!response.ok || !result.verified || !result.verificationToken) throw new Error(result.error || 'The code could not be verified.');
      setOtpOpen(false);
      await submitVerifiedApplication(result.verificationToken);
    } catch (cause) {
      if (registrationId) setPaymentError(true);
      setStatus(cause instanceof Error ? cause.message : 'Application verification failed.');
    } finally { setLoading(false); }
  };

  const checkExistingIdentity = async () => {
    if (!course) return;
    setIdentityLoading(true); setIdentityStatus('');
    try {
      const response = await fetch('/api/enrollments/identity-check', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'check',courseId:course.id,identityType,identityNumber,phone:identityPhone})
      });
      const result = await response.json() as {found?:boolean;canContinue?:boolean;phoneMismatch?:boolean;verificationRequired?:boolean;message?:string;error?:string};
      if (!response.ok) throw new Error(result.error || 'Identity check failed.');
      if (result.phoneMismatch) { setIdentityStatus(result.message || 'The registered phone does not match. Contact Admissions.'); return; }
      if (!result.found && result.canContinue) {
        setPrefill({identityType,identityNumber,phone:identityPhone});
        setIdentityCleared(true);
        setIdentityStatus(result.message || 'No existing record found. Continue with a new application.');
        return;
      }
      if (result.verificationRequired) {
        setIdentityOtpOpen(true);
        setIdentityStatus(result.message || 'Verify the existing student record using the registered contacts.');
      }
    } catch (cause) {
      setIdentityStatus(cause instanceof Error ? cause.message : 'Could not verify identity.');
    } finally { setIdentityLoading(false); }
  };

  const verifyExistingIdentity = async () => {
    if (!course) return;
    setIdentityLoading(true); setIdentityStatus('');
    try {
      const response = await fetch('/api/enrollments/identity-check', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'verify',courseId:course.id,identityType,identityNumber,phone:identityPhone,emailOtp:identityEmailOtp,smsOtp:identitySmsOtp})
      });
      const result = await response.json() as {verified?:boolean;verificationToken?:string;prefill?:Record<string,string>;activeCourses?:Array<{courseId:string;title:string;status:string}>;message?:string;error?:string};
      if (!response.ok || !result.verified || !result.verificationToken) throw new Error(result.error || 'Identity verification failed.');
      const values=result.prefill||{};
      setPrefill(values);
      setExistingCourses(result.activeCourses||[]);
      setVerifiedToken(result.verificationToken);
      setGeo({county:values.county||'',subCounty:values.subCounty||'',ward:values.ward||'',division:values.division||'',location:values.location||'',subLocation:values.subLocation||''});
      if(values.preferredIntake)setPreferredIntake(values.preferredIntake);
      setIdentityOtpOpen(false);
      setIdentityCleared(true);
      setIdentityStatus(result.message || 'Existing student details loaded.');
      setStep(0);
    } catch (cause) {
      setIdentityOtpOpen(false);
      setIdentityStatus(cause instanceof Error ? cause.message : 'Identity verification failed.');
    } finally { setIdentityLoading(false); }
  };

  const goNextStep = () => {
    if (!validateStep()) return;
    if (step === 6) {
      const form=document.getElementById('navstar-application-form') as HTMLFormElement|null;
      if(form) setReviewData(Object.fromEntries(new FormData(form).entries()) as unknown as Record<string,string>);
    }
    setStep(value=>Math.min(7,value+1));
    setStatus('');
  };

  const handleFinalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateStep()) return;
    if (!course) return;
    const formData = new FormData(event.currentTarget);
    setLoading(true); setStatus('');
    try { if (verifiedToken) await submitVerifiedApplication(verifiedToken); else await requestOtp(formData); }
    catch (cause) { if (registrationId) setPaymentError(true); setStatus(cause instanceof Error ? cause.message : 'Could not start verification.'); }
    finally { setLoading(false); }
  };

  if (!course) return null;
  const fieldClass = 'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900';
  const textAreaClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
  const currentStep = steps[step];

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050d1b] py-8 text-slate-900 sm:py-12"><div className="pointer-events-none absolute -left-40 top-20 h-[30rem] w-[30rem] rounded-full bg-blue-600/10 blur-3xl"/><div className="pointer-events-none absolute -right-40 top-[38rem] h-[30rem] w-[30rem] rounded-full bg-emerald-500/10 blur-3xl"/>
      <div className="relative z-10 container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-200 transition hover:text-white"><ArrowLeft className="h-4 w-4"/> Courses</Link>
        <div className="relative mb-7 mt-5 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#07172f] via-[#103b68] to-[#07594d] px-6 py-8 text-white shadow-2xl shadow-black/30 sm:px-9 sm:py-9">
          <div className="pointer-events-none absolute -right-12 -top-20 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl"/><p className="relative text-[10px] font-black uppercase tracking-[.24em] text-amber-300">NAVSTAR DIGITAL HUB · ADMISSIONS</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Student application</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">A guided application with secure identity checks, contact verification and M-Pesa payment confirmation.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-white/15 px-3 py-1.5">{course.title}</span><span className="rounded-full bg-white/15 px-3 py-1.5">{course.duration}</span><span className="rounded-full bg-amber-300 px-3 py-1.5 text-blue-950">KSh {Number(course.price).toLocaleString('en-KE')}</span></div>
        </div>
        {!identityCleared && <Card className="mb-6 overflow-hidden rounded-2xl border border-blue-200 shadow-2xl shadow-black/20">
          <CardHeader className="bg-gradient-to-r from-blue-950 via-blue-800 to-emerald-800 text-white">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-amber-300">Step 1 · Existing student check</p>
            <CardTitle className="text-xl text-white">Confirm your identity before applying</CardTitle>
            <CardDescription className="text-blue-100">Selected course: {course.title} · {course.duration} · KSh {Number(course.price).toLocaleString('en-KE')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="precheck-identity-type">Choose identity document</Label><select id="precheck-identity-type" value={identityType} onChange={event=>setIdentityType(event.target.value)} className={fieldClass}><option value="national-id">National ID</option><option value="maisha-card">Maisha Card</option><option value="birth-certificate">Birth Certificate</option><option value="passport">Passport</option></select></div>
            <div className="space-y-2"><Label htmlFor="precheck-identity-number">Identity document number</Label><Input id="precheck-identity-number" value={identityNumber} onChange={event=>setIdentityNumber(event.target.value.toUpperCase().replace(/\s/g,''))} autoComplete="off" placeholder="Enter document number" /></div>
            <div className="space-y-2"><Label htmlFor="precheck-phone">Registered mobile number</Label><Input id="precheck-phone" value={identityPhone} onChange={event=>setIdentityPhone(event.target.value)} inputMode="tel" placeholder="07xx xxx xxx"/></div>
            <p className="text-xs leading-5 text-slate-500 sm:col-span-2">Navstar checks its own student register. If a record exists, verification codes go only to the email and phone already registered on that record. Your details will not be shown until both codes are verified. If you no longer have access to the registered phone, do not start a second account; contact <a className="font-semibold text-blue-800 underline" href="mailto:navstardigitalhub@gmail.com?subject=Secure%20student%20phone%20update">Admissions for a secure phone-number update</a>.</p>
            <div className="sm:col-span-2"><Button type="button" disabled={identityLoading||identityNumber.trim().length<3||identityPhone.trim().length<9} onClick={()=>void checkExistingIdentity()} className="w-full bg-blue-800 hover:bg-blue-900">{identityLoading?'Checking…':'Check identity and continue'}</Button></div>
            {identityStatus&&<p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm leading-5 text-blue-950 sm:col-span-2">{identityStatus}</p>}
          </CardContent>
        </Card>}
        {identityCleared && existingCourses.length>0 && <Card className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/90 shadow-xl"><CardHeader><CardTitle className="text-base text-emerald-950">Existing Navstar course records</CardTitle><CardDescription className="text-emerald-900">Your identity has been verified. These course records were checked against the configured maximum.</CardDescription></CardHeader><CardContent className="space-y-2">{existingCourses.map(item=><div key={item.courseId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-3 text-sm"><span className="font-semibold text-slate-900">{item.title}</span><span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold capitalize text-emerald-900">{item.status.replace(/_/g,' ')}</span></div>)}</CardContent></Card>}
        {identityCleared && <>
        <div className="mb-6 grid grid-cols-4 gap-2 rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-xl sm:grid-cols-8" aria-label="Application progress">
          {steps.map((item,index)=><div key={item.title} className="min-w-0"><div className={`h-2 rounded-full ${index<=step?'bg-gradient-to-r from-blue-600 to-emerald-500':'bg-slate-700'}`}/><p className={`mt-2 hidden truncate text-[10px] font-semibold sm:block ${index===step?'text-emerald-200':'text-slate-500'}`}>{index+2}. {item.title}</p></div>)}
        </div>
        <div className={registrationId ? "hidden" : "grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]"}>
          <form id="navstar-application-form" noValidate onSubmit={handleFinalSubmit} className="min-w-0 space-y-5">
            <Card className="overflow-hidden rounded-2xl border-0 bg-white shadow-2xl shadow-black/25 ring-1 ring-slate-200">
              <CardHeader className="border-b border-blue-100 bg-gradient-to-r from-blue-50 via-white to-emerald-50/60"><CardTitle className="text-xl">Section {step+1} of {steps.length} · {currentStep.title}</CardTitle><CardDescription>{currentStep.description}</CardDescription></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div data-wizard-step={1} className={step===1?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="full-name">Full legal name *</Label><Input id="full-name" name="fullName" defaultValue={prefill.personalFullName||prefill.fullName||''} autoComplete="name" required placeholder="As shown on your identity document"/></div>
                  <div className="space-y-2"><Label htmlFor="birth-date">Date of birth *</Label><Input id="birth-date" name="dateOfBirth" defaultValue={prefill.dateOfBirth||''} type="date" max={new Date(new Date().setFullYear(new Date().getFullYear()-18)).toISOString().slice(0,10)} required/></div>
                  <div className="space-y-2"><Label htmlFor="gender">Gender</Label><select id="gender" name="gender" defaultValue={prefill.gender||''} className={fieldClass}><option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Another identity</option></select></div>
                  <div className="space-y-2"><Label htmlFor="nationality">Nationality</Label><Input id="nationality" name="nationality" autoComplete="country-name" defaultValue={prefill.nationality||'Kenyan'}/></div>
                  <div className="space-y-2"><Label htmlFor="email">Email address *</Label><Input id="email" name="email" defaultValue={prefill.email||''} type="email" autoComplete="email" required placeholder="you@example.com"/></div>
                  <div className="space-y-2"><Label htmlFor="phone">M-Pesa / mobile number *</Label><Input id="phone" name="phone" defaultValue={prefill.phone||''} inputMode="tel" autoComplete="tel" pattern="(?:0[17][0-9]{8}|254[17][0-9]{8})" required placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label htmlFor="religion">Religion</Label><select id="religion" name="religion" defaultValue={prefill.religion||''} required className={fieldClass}><option value="">Select religion</option>{['Christianity','Islam','Hinduism','Traditional / Indigenous','Other','Prefer not to say'].map(value=><option key={value}>{value}</option>)}</select></div>
                  <div className="space-y-2"><Label htmlFor="ethnicity">Ethnicity</Label><Input id="ethnicity" name="ethnicity" defaultValue={prefill.ethnicity||''} required placeholder="Enter your ethnicity"/></div>
                </div>
                <div data-wizard-step={2} className={step===2?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  
                  <div className="sm:col-span-2 space-y-2"><Label>Residential location *</Label><p className="text-xs text-slate-500">Choose each administrative area from its dropdown. These details are required for your student record.</p><GeographyPicker county={geo.county} subCounty={geo.subCounty} ward={geo.ward} division={geo.division} location={geo.location} subLocation={geo.subLocation} requireAll onChange={values=>setGeo({...values,division:values.division||''})}/><input type="hidden" name="county" value={geo.county}/><input type="hidden" name="subCounty" value={geo.subCounty}/><input type="hidden" name="ward" value={geo.ward}/><input type="hidden" name="division" value={geo.division}/><input type="hidden" name="location" value={geo.location}/><input type="hidden" name="subLocation" value={geo.subLocation}/><input type="hidden" name="country" value="Kenya"/></div>
                  <div className="space-y-2"><Label htmlFor="province">Province / Region</Label><Input id="province" name="province" defaultValue={prefill.province||''} placeholder="Optional province / region"/></div>
                  <div className="space-y-2"><Label htmlFor="postal-code">Postal code</Label><Input id="postal-code" name="postalCode" defaultValue={prefill.postalCode||''} placeholder="Postal code"/></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="street">Street / Estate / Building</Label><Input id="street" name="street" defaultValue={prefill.street||''} placeholder="Street, estate, village or building"/></div>
                </div>
                <div data-wizard-step={0} className={step===0?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2"><Label htmlFor="identity-type">Identity document *</Label><select id="identity-type" name="identityType" defaultValue={prefill.identityType||''} required className={fieldClass}><option value="">Select document</option><option value="national-id">National ID</option><option value="maisha-card">Maisha Card</option><option value="birth-certificate">Birth Certificate</option><option value="passport">Passport</option></select></div>
                  <div className="space-y-2"><Label htmlFor="identity-number">Document number *</Label><Input id="identity-number" name="identityNumber" defaultValue={prefill.identityNumber||''} autoComplete="off" required/></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="id-name-document">Full name exactly as printed on identity document *</Label><Input id="id-name-document" name="idNameAsPerDocument" defaultValue={prefill.idNameAsPerDocument||prefill.fullName||''} required placeholder="Enter the name exactly as shown on your ID / passport"/></div>
                  <div className="space-y-2"><Label htmlFor="education-level">Highest education level *</Label><select id="education-level" name="educationLevel" value={educationLevel} onChange={event=>setEducationLevel(event.target.value)} required className={fieldClass}><option value="">Select level</option>{['Never Attended','Primary','Secondary','Certificate','Diploma','Degree','Postgraduate'].map(value=><option key={value}>{value}</option>)}</select></div>
                  <div className="space-y-2"><Label htmlFor="education-year">Year completed</Label><Input id="education-year" name="educationYearCompleted" defaultValue={prefill.educationYearCompleted||''} type="number" min="1950" max={new Date().getFullYear()} required={!!educationLevel && educationLevel!=='Never Attended'} placeholder="e.g. 2024"/></div>
                  <div className="space-y-2"><Label htmlFor="current-status">Current status</Label><select id="current-status" name="currentStatus" defaultValue={prefill.currentStatus||''} required className={fieldClass}><option value="">Select status</option><option>Student</option><option>Employed</option><option>Self-employed</option><option>Unemployed</option><option>Other</option></select></div>
                  <div className="space-y-2"><Label htmlFor="identity-document-upload">Upload identity document</Label><Input id="identity-document-upload" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={event=>void uploadApplicationDocument(event.target.files?.[0],'identity')}/><p className="text-xs text-slate-500">{identityDocumentKey?'Uploaded: '+(documentNames[identityDocumentKey]||'identity document'):'PDF, JPG, PNG or WebP · maximum 10 MB'}</p></div>
                  <div className="space-y-2"><Label htmlFor="education-documents-upload">Education certificates / results slips</Label><Input id="education-documents-upload" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={async event=>{for (const file of Array.from(event.target.files||[])) await uploadApplicationDocument(file,'education')}}/><p className="text-xs text-slate-500">{educationDocumentKeys.length} education document(s) uploaded.</p></div>
                  <input type="hidden" name="identityDocumentKey" value={identityDocumentKey}/>
                  <input type="hidden" name="educationDocumentKeys" value={JSON.stringify(educationDocumentKeys)}/>
                  <input type="hidden" name="country" value="Kenya"/>
                  <p className="text-xs leading-5 text-slate-500 sm:col-span-2">Your identity details and supporting documents are stored securely for admissions verification.</p>
                </div>
                <div data-wizard-step={3} className={step===3?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2"><Label htmlFor="selected-course">Select course *</Label><select id="selected-course" name="selectedCourseTitle" value={course.id} onChange={event=>{const selected=availableCourses.find(item=>item.id===event.target.value);if(selected)setCourse(selected);}} required className={fieldClass}>{availableCourses.map(item=><option key={item.id} value={item.id}>{item.title} · KSh {Number(item.price||0).toLocaleString('en-KE')}</option>)}</select><p className="text-xs text-slate-500">You can change the course here. The official fee and application details update with your selection.</p></div>
                  <div className="space-y-2"><Label htmlFor="study-mode">Study mode *</Label><select id="study-mode" name="studyMode" defaultValue={prefill.studyMode||''} required className={fieldClass}><option value="">Select mode</option><option>On campus</option><option>Online</option><option>Hybrid</option></select></div>
                  <div className="space-y-2"><Label htmlFor="study-goal">Learning goal</Label><Input id="study-goal" name="learningGoal" placeholder="What do you hope to achieve?"/></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="experience">Relevant experience or learning goals</Label><textarea id="experience" name="experience" rows={4} className={textAreaClass} placeholder="Tell us about your experience and what you hope to learn."/></div>
                </div>
                <div data-wizard-step={1} className={step===1?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2"><Label htmlFor="parents-status">Parental status</Label><select id="parents-status" name="parentsStatus" value={parentStatus} onChange={event=>setParentStatus(event.target.value)} required className={fieldClass}><option value="">Select parental status</option><option>Both Parents Alive</option><option>Father Only Alive</option><option>Mother Only Alive</option><option>Both Parents Deceased</option><option>Parents Separated / Divorced</option><option>Raised by Guardian</option><option>Prefer Not to Say</option></select></div>
                  <div className="space-y-2"><Label htmlFor="father-name">Father's full name</Label><Input id="father-name" name="fatherName" defaultValue={prefill.fatherName||''} required={['Both Parents Alive','Father Only Alive'].includes(parentStatus)} placeholder="Father's full name"/></div>
                  <div className="space-y-2"><Label htmlFor="father-phone">Father's phone</Label><Input id="father-phone" name="fatherPhone" defaultValue={prefill.fatherPhone||''} required={['Both Parents Alive','Father Only Alive'].includes(parentStatus)} inputMode="tel" pattern="0[17][0-9]{8}" placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label htmlFor="mother-name">Mother's full name</Label><Input id="mother-name" name="motherName" defaultValue={prefill.motherName||''} required={['Both Parents Alive','Mother Only Alive'].includes(parentStatus)} placeholder="Mother's full name"/></div>
                  <div className="space-y-2"><Label htmlFor="mother-phone">Mother's phone</Label><Input id="mother-phone" name="motherPhone" defaultValue={prefill.motherPhone||''} required={['Both Parents Alive','Mother Only Alive'].includes(parentStatus)} inputMode="tel" pattern="0[17][0-9]{8}" placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label htmlFor="guardian-name">Guardian's full name</Label><Input id="guardian-name" name="guardianName" defaultValue={prefill.guardianName||''} required={['Both Parents Deceased','Parents Separated / Divorced','Raised by Guardian'].includes(parentStatus)} placeholder="Guardian's full name"/></div>
                  <div className="space-y-2"><Label htmlFor="guardian-phone">Guardian's phone</Label><Input id="guardian-phone" name="guardianPhone" defaultValue={prefill.guardianPhone||''} required={['Both Parents Deceased','Parents Separated / Divorced','Raised by Guardian'].includes(parentStatus)} inputMode="tel" pattern="0[17][0-9]{8}" placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label htmlFor="kin-name">Next of kin full name *</Label><Input id="kin-name" name="nextOfKinName" defaultValue={prefill.nextOfKinName||''} required placeholder="Full name"/></div>
                  <div className="space-y-2"><Label htmlFor="kin-relationship">Relationship *</Label><select id="kin-relationship" name="nextOfKinRelationship" defaultValue={prefill.nextOfKinRelationship||''} required className={fieldClass}><option value="">Select relationship</option>{['Father','Mother','Sibling','Spouse','Uncle','Aunt','Cousin','Guardian','Other'].map(value=><option key={value}>{value}</option>)}</select></div>
                  <div className="space-y-2"><Label htmlFor="kin-phone">Next of kin phone *</Label><Input id="kin-phone" name="nextOfKinPhone" defaultValue={prefill.nextOfKinPhone||''} required inputMode="tel" pattern="0[17][0-9]{8}" placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label htmlFor="emergency-name">Emergency contact full name *</Label><Input id="emergency-name" name="emergencyContactName" defaultValue={prefill.emergencyContactName||''} required/></div>
                  <div className="space-y-2"><Label htmlFor="emergency-phone">Emergency contact phone *</Label><Input id="emergency-phone" name="emergencyContactPhone" defaultValue={prefill.emergencyContactPhone||''} inputMode="tel" pattern="0[17][0-9]{8}" required/></div>
                  <div className="space-y-2"><Label htmlFor="relationship">Relationship to applicant</Label><Input id="relationship" name="emergencyContactRelationship" defaultValue={prefill.emergencyContactRelationship||''} placeholder="Parent, guardian, spouse, friend…"/></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="support-needs">Accessibility or learning support needs</Label><textarea id="support-needs" name="supportNeeds" defaultValue={prefill.supportNeeds||''} rows={4} className={textAreaClass} placeholder="Optional"/></div>
                </div>
                <div data-wizard-step={4} className={step===4?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2"><Label htmlFor="preferred-intake">Preferred intake *</Label><Input id="preferred-intake" name="preferredIntake" value={preferredIntake} readOnly required placeholder="Assigned from Navstar's active intake calendar"/></div>
                  <div className="space-y-2"><Label htmlFor="campus-name">Preferred campus</Label><Input id="campus-name" name="campusName" value={campusName} onChange={event=>setCampusName(event.target.value)} placeholder="Enter your preferred campus"/></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="campus-location">Campus location</Label><Input id="campus-location" name="campusLocation" value={campusLocation} onChange={event=>setCampusLocation(event.target.value)} placeholder="Campus town / location"/></div>
                </div>
                <div data-wizard-step={5} className={step===5?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="space-y-2"><Label htmlFor="referral-source">How did you hear about Navstar? *</Label><select id="referral-source" name="referralSource" value={referralSource} onChange={event=>setReferralSource(event.target.value)} required className={fieldClass}><option value="">Select an option</option>{['Social Media','Friend / Family','Navstar Student Referral (I have a referral code)','Google Search','WhatsApp / Telegram Group','Radio','TV','Newspaper / Magazine','Flyer / Poster / Banner','Church / Mosque / Community Event','School / Teacher / Career Fair','Former Student / Alumni','Walked Past the Campus','Other'].map(value=><option key={value}>{value}</option>)}</select></div>
                  {referralSource==='Social Media'&&<div className="space-y-2"><Label htmlFor="referral-detail">Which platform? *</Label><select id="referral-detail" name="referralDetail" value={referralDetail} onChange={event=>setReferralDetail(event.target.value)} required className={fieldClass}><option value="">Select platform</option>{['Facebook','Instagram','TikTok','X (Twitter)','YouTube','LinkedIn','WhatsApp','Telegram','Snapchat'].map(value=><option key={value}>{value}</option>)}</select></div>}
                  {referralSource==='Friend / Family'&&<div className="space-y-2"><Label htmlFor="friend-is-student">Is your friend / relative a Navstar student? *</Label><select id="friend-is-student" name="friendIsStudent" value={friendIsStudent} onChange={event=>setFriendIsStudent(event.target.value)} required className={fieldClass}><option value="">Select</option><option value="Yes">Yes — I have their referral code</option><option value="No">No</option></select></div>}
                  {referralSource==='Other'&&<div className="space-y-2"><Label htmlFor="referral-other">Please specify *</Label><Input id="referral-other" name="referralDetail" value={referralDetail} onChange={event=>setReferralDetail(event.target.value)} required/></div>}
                  {(referralSource==='Navstar Student Referral (I have a referral code)'||(referralSource==='Friend / Family'&&friendIsStudent==='Yes'))&&<div className="space-y-2 sm:col-span-2"><Label htmlFor="referral-code">Student referral code *</Label><Input id="referral-code" name="referrerCode" required placeholder="Enter your friend's Navstar referral code"/></div>}
                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950 sm:col-span-2">Your referral details help Navstar understand how applicants discover our courses. A student referral code may be verified by Admissions.</div>
                </div>
                <div data-wizard-step={6} className={step===6?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950 sm:col-span-2"><p className="font-bold">Official course fee</p><p className="mt-1 text-2xl font-black">KSh {Number(course.price).toLocaleString('en-KE')}</p><p className="mt-2">Navstar calculates the required initial admission payment from the approved fee structure. After you verify your email and phone on the final step, the system sends a secure M-Pesa STK prompt to your registered phone.</p><p className="mt-2">Your application is not marked paid until Safaricom confirms the transaction. Never share your M-Pesa PIN or one-time verification codes.</p></div>
                  <div className="space-y-2"><Label htmlFor="payment-phone">M-Pesa phone number *</Label><Input id="payment-phone" name="paymentPhone" defaultValue={prefill.phone||''} inputMode="tel" pattern="(?:0[17][0-9]{8}|254[17][0-9]{8})" required placeholder="07xx xxx xxx"/></div>
                  <div className="space-y-2"><Label>Payment method</Label><Input value="M-Pesa STK Push" readOnly/></div>
                  <div className="sm:col-span-2"><Label htmlFor="passport-photo-upload">Passport-size photo (optional)</Label><Input id="passport-photo-upload" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>void uploadApplicationDocument(event.target.files?.[0],'passport-photo')}/><p className="text-xs text-slate-500">{passportPhotoKey?'Uploaded: '+(documentNames[passportPhotoKey]||'passport photo'):'JPG, PNG or WebP · maximum 10 MB'}</p><input type="hidden" name="passportPhotoKey" value={passportPhotoKey}/></div>
                </div>
                <div data-wizard-step={7} className={step===7?'grid gap-4 sm:grid-cols-2':'hidden'}>
                  <div className="rounded-xl border bg-slate-50 p-4 text-sm leading-6 text-slate-700 sm:col-span-2"><p className="font-bold text-slate-950">Application review</p><p>Course: {course.title} · {course.duration}</p><p>Applicant: {reviewData.fullName || '—'}</p><p>Email: {reviewData.email || '—'} · Phone: {reviewData.phone || '—'}</p><p>Identity: {reviewData.identityType || '—'} · {reviewData.identityNumber || '—'}</p><p>Education: {reviewData.educationLevel || '—'} {reviewData.educationYearCompleted ? '· '+reviewData.educationYearCompleted : ''}</p><p>Location: {geo.county} / {geo.subCounty} / {geo.ward} / {geo.division} / {geo.location} / {geo.subLocation}</p><p>Preferred intake: {preferredIntake || 'Current intake'}</p><p>Campus: {campusName || 'To be confirmed'} {campusLocation ? '· '+campusLocation : ''}</p><p>Referral: {reviewData.referralSource || referralSource || 'Not selected'} {reviewData.referralDetail || referralDetail ? '· '+(reviewData.referralDetail || referralDetail) : ''}</p><p>Supporting documents uploaded: {(identityDocumentKey?1:0)+educationDocumentKeys.length+(passportPhotoKey?1:0)}</p><p>Study mode: {reviewData.studyMode || '—'}</p><p>Emergency contact: {reviewData.emergencyContactName || '—'} · {reviewData.emergencyContactPhone || '—'}</p><p>Next of kin: {reviewData.nextOfKinName || '—'} · {reviewData.nextOfKinRelationship || '—'} · {reviewData.nextOfKinPhone || '—'}</p><p>Course: {course.title}</p><p>Published course fee: KSh {Number(course.price).toLocaleString('en-KE')}</p><p>The first payment must be at least KSh 100 and must cover the Admission fee configured by Navstar Administration. The Admission fee is included in the published course fee total. You may clear the remaining balance in later instalments through your Student Portal.</p><p className="mt-2">After you submit this section, a one-time code will be sent to both your email and mobile phone. You must verify both contact channels before the application is saved and the M-Pesa payment prompt is requested.</p></div>
                  <label className="flex items-start gap-3 rounded-xl border bg-white p-4 text-sm leading-6 text-slate-700 sm:col-span-2"><input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-blue-800"/><span>I confirm that the information supplied is accurate and consent to Navstar Digital Hub using it for admissions, student administration and official communication. *</span></label>
                </div>
              </CardContent>
            </Card>
            <input type="hidden" name="identityDocumentKey" value={identityDocumentKey}/>
            <input type="hidden" name="passportPhotoKey" value={passportPhotoKey}/>
            <input type="hidden" name="educationDocumentKeys" value={JSON.stringify(educationDocumentKeys)}/>
            <input type="hidden" name="campusName" value={campusName}/>
            <input type="hidden" name="campusLocation" value={campusLocation}/>
            <input type="hidden" name="referralSource" value={referralSource}/>
            <input type="hidden" name="referralDetail" value={referralDetail}/>
            <input type="hidden" name="friendIsStudent" value={friendIsStudent}/>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={step===0||loading} onClick={()=>{setStep(value=>Math.max(0,value-1));setStatus('');}}><ChevronLeft className="mr-1 h-4 w-4"/>Back</Button>
              {step<7?<Button type="button" disabled={loading||uploadingDocuments} onClick={goNextStep} className="bg-blue-800 hover:bg-blue-900">Continue <ChevronRight className="ml-1 h-4 w-4"/></Button>:<Button type="submit" disabled={loading} className="bg-blue-800 hover:bg-blue-900">{loading?'Processing…':'Verify contacts and continue'}</Button>}
            </div>
            {status&&<p role="status" className="rounded-xl border bg-white p-4 text-sm text-slate-700">{status}</p>}
            {paymentMessage&&<p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-900">{paymentMessage}</p>}


          </form>
          <aside className="space-y-4 lg:sticky lg:top-24">
            <Card className="overflow-hidden rounded-2xl border-0 bg-white shadow-2xl shadow-black/25 ring-1 ring-slate-200"><CardHeader><CardTitle className="text-lg">Application summary</CardTitle><CardDescription>Official published course details</CardDescription></CardHeader><CardContent className="space-y-4"><div className="aspect-video overflow-hidden rounded-lg bg-slate-100"><img src={course.image} alt={course.title} className="h-full w-full object-cover"/></div><div><h2 className="font-bold text-slate-950">{course.title}</h2><p className="mt-1 text-sm text-slate-500">{course.duration} · {course.category}</p></div><div className="flex justify-between border-t pt-4 text-sm"><span className="text-slate-600">Published course fee</span><strong>KSh {Number(course.price).toLocaleString('en-KE')}</strong></div><div className="rounded-lg bg-blue-50 p-3 text-sm"><p className="font-bold text-blue-950">How payment works</p><p className="mt-1 leading-5 text-blue-900">After contact verification, Navstar sends an M-Pesa prompt for the configured admission fee. You must approve it on your phone. The remaining course balance can be paid later.</p></div></CardContent></Card>
            <div className="rounded-xl border border-emerald-300/20 border-l-4 border-l-emerald-400 bg-slate-900 p-4 text-sm text-slate-200 shadow-xl"><p className="font-bold">Secure admissions</p><p className="mt-2 leading-5">Email and mobile OTP verification is required. Payment is only marked successful after Safaricom confirms it.</p></div>
            <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-900/80 p-4 text-xs leading-5 text-slate-400"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0"/>Applicant records are stored in the protected Navstar admissions register.</div>
          </aside>
        </div>
        {(loading || uploadingDocuments) && <PaymentProcessingIndicator state="processing" authenticated={paymentAuthenticated} title={registrationId ? 'Submitting your application' : uploadingDocuments ? 'Uploading your documents' : 'Verifying your details'} description={registrationId ? 'Your verified application is being saved and the initial M-Pesa prompt is being sent. Please wait.' : uploadingDocuments ? 'Your supporting documents are being securely uploaded.' : 'Please wait while Navstar verifies your contact details securely.'}/>}
        {registrationId && <Card className={paymentConfirmed ? 'mt-6 border-emerald-300 shadow-lg' : paymentError ? 'mt-6 border-rose-300 shadow-lg' : 'mt-6 border-amber-300 shadow-lg'}>
          <CardHeader className={paymentConfirmed ? 'bg-emerald-50' : paymentError ? 'bg-rose-50' : 'bg-amber-50'}>
            <CardTitle className="flex items-center gap-2">
              {paymentConfirmed ? <CheckCircle2 className="h-6 w-6 text-emerald-700"/> : paymentError ? <XCircle className="h-6 w-6 text-rose-700"/> : <AlertCircle className="h-6 w-6 text-amber-700"/>}
              {paymentConfirmed ? 'Application submitted successfully' : paymentError ? 'Application saved · payment not completed' : 'Application saved · awaiting payment confirmation'}
            </CardTitle>
            <CardDescription>Application reference: <strong>{registrationReference}</strong></CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-5 text-sm text-slate-700">
            <div className="rounded-xl border bg-white p-4">
              <p className="text-xs font-black uppercase tracking-wide text-blue-800">Application payment</p>
              <p className="mt-1 text-2xl font-black text-slate-950">KSh {paymentAmount.toLocaleString('en-KE')}</p>
              <p className="mt-1 leading-6">{paymentConfirmed ? 'Safaricom has confirmed the required initial payment. Admissions will review your application and send the decision to your verified contacts.' : paymentError ? (status || 'The payment was not completed. Your application has been saved, so you do not need to fill in another form.') : (status || paymentMessage || 'The M-Pesa request is awaiting Safaricom confirmation. Check your phone and M-Pesa messages before taking further action.')}</p>
            </div>
            {installments.length>0 && <div className="rounded-xl border p-3"><p className="font-bold">Published course fee instalments</p>{installments.map((item,index)=><p key={index} className="mt-1">{item.label}: KSh {item.amount.toLocaleString('en-KE')} {item.dueDate?'· Due '+item.dueDate:''}</p>)}</div>}
            <Link to="/login?role=student" className="inline-flex w-full items-center justify-center rounded-xl bg-blue-800 px-4 py-3 font-bold text-white hover:bg-blue-900">Continue to Student Portal</Link>
            <p className="text-xs leading-5 text-slate-500">Your application reference is saved. Do not submit another application. Any outstanding fee can be checked through your Student Portal or Admissions.</p>
          </CardContent>
        </Card>}
        </>}
      </div>
      {identityOtpOpen&&<div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-800"><ShieldCheck className="h-6 w-6"/></div><h2 className="text-xl font-bold text-slate-950">Verify existing student record</h2><p className="mt-2 text-sm leading-6 text-slate-600">Enter the separate six-digit codes sent to the registered email and phone on your Navstar student record.</p><div className="mt-5 space-y-3"><div><Label htmlFor="identity-email-otp">Registered email code</Label><Input id="identity-email-otp" value={identityEmailOtp} onChange={event=>setIdentityEmailOtp(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" maxLength={6} className="mt-1 h-12 text-center text-xl tracking-[.4em]"/></div><div><Label htmlFor="identity-sms-otp">Registered SMS code</Label><Input id="identity-sms-otp" value={identitySmsOtp} onChange={event=>setIdentitySmsOtp(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" maxLength={6} className="mt-1 h-12 text-center text-xl tracking-[.4em]"/></div></div><div className="mt-5 flex gap-2"><Button type="button" variant="outline" className="flex-1" disabled={identityLoading} onClick={()=>setIdentityOtpOpen(false)}>Cancel</Button><Button type="button" className="flex-1 bg-blue-800" disabled={identityLoading||identityEmailOtp.length!==6||identitySmsOtp.length!==6} onClick={()=>void verifyExistingIdentity()}>{identityLoading?'Verifying…':'Verify and load details'}</Button></div></div></div>}
      {otpOpen&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-800"><ShieldCheck className="h-6 w-6"/></div><h2 className="text-xl font-bold text-slate-950">Verify your contacts</h2><p className="mt-2 text-sm leading-6 text-slate-600">Enter the separate six-digit codes sent to your email and mobile phone.</p><div className="mt-5 space-y-3"><div><Label htmlFor="application-email-otp">Code sent to your email</Label><Input id="application-email-otp" value={emailOtp} onChange={event=>setEmailOtp(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" placeholder="Email code" className="mt-1 h-12 text-center text-xl tracking-[.4em]" maxLength={6}/></div><div><Label htmlFor="application-sms-otp">Code sent by SMS to your phone</Label><Input id="application-sms-otp" value={smsOtp} onChange={event=>setSmsOtp(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" placeholder="SMS code" className="mt-1 h-12 text-center text-xl tracking-[.4em]" maxLength={6}/></div></div><div className="mt-5 flex gap-2"><Button variant="outline" className="flex-1" disabled={loading} onClick={()=>setOtpOpen(false)}>Cancel</Button><Button className="flex-1 bg-blue-800" disabled={loading||emailOtp.length!==6||smsOtp.length!==6} onClick={()=>void verifyOtpAndPay()}>{loading?'Verifying…':'Verify and pay'}</Button></div><p className="mt-3 text-xs text-slate-500">Codes expire after 10 minutes. Do not share your code with anyone.</p></div></div>}
    </main>
  );
}
