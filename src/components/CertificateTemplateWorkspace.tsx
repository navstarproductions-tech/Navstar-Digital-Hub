import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CertificateTemplateCenter } from '@/components/CertificateTemplateCenter';
import { CertificateTemplateStudio } from '@/components/CertificateTemplateStudio';

export function CertificateTemplateWorkspace(){
 const [view,setView]=useState<'base44'|'artwork'>('base44');
 return <div className="space-y-4">
  <div className="flex flex-wrap gap-2 rounded-xl border border-slate-700 bg-slate-900 p-2">
   <Button size="sm" variant={view==='base44'?'default':'outline'} onClick={()=>setView('base44')}>Base44 Template Center</Button>
   <Button size="sm" variant={view==='artwork'?'default':'outline'} onClick={()=>setView('artwork')}>A4 Artwork / PowerPoint Studio</Button>
  </div>
  {view==='base44'?<CertificateTemplateCenter/>:<CertificateTemplateStudio/>}
 </div>;
}
