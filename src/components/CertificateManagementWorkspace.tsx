import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { printNavstarCertificate } from '@/lib/certificatePrint';

type Graduate = { user_id: string; course_id: string; student_name: string; course_title: string; status: string; completed_at?: string | null; admission_number?: string | null };
type Certificate = { id: string; certificateId?: string; userId: string; courseId: string; certificateNo: string; publicToken: string; status: string; issuedAt: string; studentName: string; studentId?: string; courseTitle: string; snapshot: Record<string,any> };
const panel='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const escapeHtml=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));

export function CertificateManagementWorkspace() {
  const [graduates,setGraduates]=useState<Graduate[]>([]);
  const [certificates,setCertificates]=useState<Certificate[]>([]);
  const [selected,setSelected]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [template,setTemplate]=useState<Record<string,any>>({});

  const load=async()=>{
    setLoading(true);setError('');
    try{
      const [academicResponse,certificateResponse]=await Promise.all([
        fetch('/api/academic',{credentials:'same-origin',cache:'no-store'}),
        fetch('/api/admin/certificates',{credentials:'same-origin',cache:'no-store'})
      ]);
      const [academic,certificateData]=await Promise.all([academicResponse.json(),certificateResponse.json()]);
      if(!academicResponse.ok)throw new Error(academic.error||'Graduation records could not be loaded.');
      if(!certificateResponse.ok)throw new Error(certificateData.error||'Certificate register could not be loaded.');
      setGraduates((academic.graduation||[]).filter((row:Graduate)=>row.status==='graduated'));
      setCertificates(certificateData.certificates||[]);
      try { const templateResponse=await fetch('/api/admin/certificate-settings',{credentials:'same-origin',cache:'no-store'}); if(templateResponse.ok){const templateData=await templateResponse.json();setTemplate(templateData.settings||{});} } catch {}
    }catch(cause){setError(cause instanceof Error?cause.message:'Certificate records could not be loaded.');}
    finally{setLoading(false);}
  };
  useEffect(()=>{void load();},[]);

  const issue=async()=>{
    if(!selected){setError('Select a graduated student and course.');return;}
    const [studentId,courseId]=selected.split('|');
    if(!studentId||!courseId){setError('Select a valid graduation record.');return;}
    if(!window.confirm('Issue a permanent Navstar completion certificate for this graduated student?'))return;
    setBusy(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/admin/certificates',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({studentId,courseId})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Certificate could not be issued.');
      setNotice('Certificate issued successfully. Serial: '+result.certificateNo+' · Certificate ID: '+(result.certificateId||result.snapshot?.certificateId||'generated')+'. The student has received an in-app notification.');
      setSelected('');
      await load();
    }catch(cause){setError(cause instanceof Error?cause.message:'Certificate could not be issued.');}
    finally{setBusy(false);}
  };

  const revoke=async(certificate:Certificate)=>{
    const reason=window.prompt('Enter the reason for revoking certificate '+certificate.certificateNo+'.');
    if(!reason||reason.trim().length<5)return;
    if(!window.confirm('Revoke this certificate? Its public verification will become invalid.'))return;
    setBusy(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/admin/certificates',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:certificate.id,action:'revoke',reason:reason.trim()})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Certificate could not be revoked.');
      setNotice('Certificate '+certificate.certificateNo+' has been revoked and its verification status is now invalid.');
      await load();
    }catch(cause){setError(cause instanceof Error?cause.message:'Certificate could not be revoked.');}
    finally{setBusy(false);}
  };

  const print=(certificate:Certificate)=>{
    const templateId=template.courseTemplates?.[certificate.courseId];
    const courseTemplate=Array.isArray(template.templateLibrary)?template.templateLibrary.find((item:any)=>item.id===templateId):null;
    const baseTemplate=Array.isArray(template.certificateTemplates)?template.certificateTemplates.find((item:any)=>item.is_active):null;
    const artworkTemplate=courseTemplate?{...template,...courseTemplate,backgroundUrl:courseTemplate.backgroundUrl||(courseTemplate.presentationUrl?'':courseTemplate.url),orientation:courseTemplate.orientation}:template;
    const activeTemplate=baseTemplate?{
      ...artworkTemplate,
      heading:baseTemplate.heading||artworkTemplate.heading,
      bodyText:baseTemplate.body_text||'',
      fontFamily:baseTemplate.font_family==='helvetica'?'Arial, sans-serif':(baseTemplate.font_family||'Georgia, serif'),
      certificateType:baseTemplate.certificate_type||'Completion',
      primaryColor:baseTemplate.primary_color||artworkTemplate.primaryColor,
      accentColor:baseTemplate.accent_color||artworkTemplate.accentColor,
      borderStyle:baseTemplate.border_style||'double',
      orientation:baseTemplate.orientation||artworkTemplate.orientation,
      showQR:baseTemplate.show_qr!==false,
      showSignatures:baseTemplate.show_signatures!==false,
      showSeal:baseTemplate.show_seal!==false,
      backgroundUrl:baseTemplate.background_url||artworkTemplate.backgroundUrl,
      background2Url:baseTemplate.background2_url||'',
      badgeUrl:baseTemplate.badge_url||artworkTemplate.badgeUrl,
      logoUrl:baseTemplate.logo_url||artworkTemplate.logoUrl,
      sealUrl:baseTemplate.seal_url||artworkTemplate.sealUrl,
      layout:baseTemplate.layout||''
    }:artworkTemplate;
    printNavstarCertificate(certificate,activeTemplate,window.location.origin,()=>setNotice('Allow pop-ups to print the certificate.'));
  };

  const processingDue=(graduate:Graduate)=>{
    const state=(template.graduateSerialProcessing||{})[graduate.user_id+'|'+graduate.course_id]||{};
    if(state.fastTrackRequested&&state.fastTrackStartedAt)return Date.now()>=Date.parse(state.fastTrackStartedAt)+10*60*1000;
    const start=Date.parse(graduate.completed_at||'');
    const days=Math.max(0,Number(template.serialProcessingDays)||0);
    return Number.isFinite(start)&&Date.now()>=start+days*86400000;
  };
  const available=graduates.filter(graduate=>processingDue(graduate)&&Boolean((template.graduateSerialProcessing||{})[graduate.user_id+'|'+graduate.course_id]?.processingApproved)&&!certificates.some(certificate=>certificate.userId===graduate.user_id&&certificate.courseId===graduate.course_id));
  return <div className="space-y-5 text-slate-900">
    <header className="rounded-2xl bg-gradient-to-r from-[#071a35] via-blue-950 to-[#16477e] p-5 text-white"><p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">NAVSTAR · ACADEMIC AWARDS</p><h2 className="mt-1 text-2xl font-black">Certificates & Verification</h2><p className="mt-1 text-sm text-blue-100">Issue permanent course-completion certificates only after an accepted enrolment, a Graduated decision and a published report card for the same course.</p><div className="mt-4 flex flex-wrap gap-3 text-sm"><span>{graduates.length} graduated records</span><span>·</span><span>{certificates.length} certificates issued</span><span>·</span><span>{available.length} eligible for issuance</span></div></header>
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <section className={panel}><h3 className="font-bold">Issue completion certificate</h3><p className="mt-1 text-sm text-slate-500">The certificate number and verification token are generated by the system after the approved serial-processing period. A student can receive only one certificate per course.</p><div className="mt-3 flex flex-wrap items-end gap-3"><label className="min-w-[260px] flex-1 text-xs font-bold">Graduated student<select className="mt-1 h-11 w-full rounded-lg border bg-white px-3 text-sm font-normal" value={selected} onChange={event=>setSelected(event.target.value)}><option value="">Select eligible graduate</option>{available.map(graduate=><option key={graduate.user_id+'|'+graduate.course_id} value={graduate.user_id+'|'+graduate.course_id}>{graduate.student_name} · {graduate.course_title}</option>)}</select></label><Button disabled={busy||!selected} onClick={()=>void issue()}>{busy?'Issuing…':'Issue certificate'}</Button></div>{!graduates.length&&!loading&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No graduate is due for issuance yet. First approve the graduate in Graduate Serial Processing after a published report card is available; the configured waiting period or 10-minute fast-track must then elapse.</p>}</section>
    <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Certificate register</h3><p className="mt-1 text-xs text-slate-500">Permanent serial numbers and public verification links.</p></div><Button size="sm" variant="outline" disabled={loading} onClick={()=>void load()}>Refresh</Button></div><div className="mt-3 overflow-x-auto rounded-lg border"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Certificate no.</th><th className="p-3">Certificate ID</th><th className="p-3">Student</th><th className="p-3">Course</th><th className="p-3">Issued</th><th className="p-3">Certificate ID</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>{certificates.map(certificate=><tr key={certificate.id} className="border-t"><td className="p-3 font-mono text-xs font-bold">{certificate.certificateNo}</td><td className="p-3 font-mono text-xs">{certificate.certificateId||certificate.snapshot?.certificateId||("NDH-CERT-"+String(certificate.issuedAt||"").slice(0,4)+"-"+String(certificate.id||"").replace(/-/g,"").slice(0,12).toUpperCase())}</td><td className="p-3">{certificate.studentName}<span className="block text-xs text-slate-500">{certificate.studentId||''}</span></td><td className="p-3">{certificate.courseTitle}</td><td className="p-3">{new Date(certificate.issuedAt).toLocaleDateString('en-KE')}</td><td className="p-3 font-mono text-xs">{certificate.certificateId||certificate.snapshot?.certificateId||("NDH-CERT-"+String(certificate.issuedAt||"").slice(0,4)+"-"+String(certificate.id||"").replace(/-/g,"").slice(0,12).toUpperCase())}</td><td className="p-3"><span className={certificate.status==='issued'?'rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700':'rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700'}>{certificate.status}</span></td><td className="p-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>print(certificate)}>Print / Save PDF</Button><a className="rounded-lg border px-3 py-2 text-xs font-bold text-blue-800" href={'/verify-certificate/'+encodeURIComponent(certificate.publicToken)} target="_blank" rel="noreferrer">Verify</a>{certificate.status==='issued'&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>void revoke(certificate)}>Revoke</Button>}</div></td></tr>)}{!loading&&certificates.length===0&&<tr><td colSpan={7} className="p-6 text-center text-sm text-slate-500">No completion certificates have been issued yet.</td></tr>}</tbody></table></div></section>
  </div>;
}
