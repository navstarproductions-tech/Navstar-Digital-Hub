import type { CertificatePrintRecord } from './certificatePrintTypes';

const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));
const date=(value:unknown)=>{const d=new Date(String(value||''));return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('en-GB',{timeZone:'Africa/Nairobi',day:'2-digit',month:'2-digit',year:'numeric'});};
const num=(value:unknown)=>Number.isFinite(Number(value))?Number(value):null;

export function printNavstarCertificate(certificate:CertificatePrintRecord,template:Record<string,any>,origin:string,onBlocked:()=>void){
 const snapshot=certificate.snapshot||{},t=template||{};
 const name=snapshot.studentName||certificate.studentName||'Graduate';
 const course=snapshot.courseTitle||certificate.courseTitle||'Course';
 const rows=Array.isArray(snapshot.academicResults)?snapshot.academicResults:[];
 const grades=Array.isArray(snapshot.grading)?snapshot.grading:[];
 const mean=num(snapshot.academicSummary?.mean);
 const meanText=mean===null?'—':mean.toFixed(1)+'%';
 const overall=esc(snapshot.academicSummary?.classification||snapshot.academicSummary?.overallClassification||snapshot.academicSummary?.grade||snapshot.academicSummary?.overallGrade||'');
 const grade=esc(snapshot.academicSummary?.grade||snapshot.academicSummary?.overallGrade||'');
 const verifyUrl=origin+'/verify-certificate/'+encodeURIComponent(certificate.publicToken);
 const issued=date(certificate.issuedAt);
 const certificateId=String(certificate.certificateId||snapshot.certificateId||('NDH-CERT-'+String(certificate.issuedAt||'').slice(0,4)+'-'+String(certificate.id||'').replace(/-/g,'').slice(0,12).toUpperCase()));
 const qr=t.showQR===false?'':'<img class="qr" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=2&data='+encodeURIComponent(verifyUrl)+'" alt="Scan to verify certificate">';
 const logo='<img class="logo" src="'+esc(t.logoUrl||'/Navstar_Official_Logo.jpg')+'" alt="Navstar Digital Hub logo">';
 const badge=t.badgeUrl?'<img class="badge" src="'+esc(t.badgeUrl)+'" alt="Award badge">':'<div class="medal"><span>★</span></div>';
 const seal=t.sealUrl?'<img class="seal" src="'+esc(t.sealUrl)+'" alt="Official seal">':'<div class="seal seal-fallback">NAVSTAR<br><b>OFFICIAL SEAL</b></div>';
 const signature=t.signatureUrl?'<img class="signature" src="'+esc(t.signatureUrl)+'" alt="Authorised signature">':'';
 const base44Values:Record<string,string>={'{{Student_Name}}':String(name),'{{Admission_No}}':String(snapshot.admissionNumber||certificate.studentId||''),'{{Course}}':String(course),'{{Grade}}':String(snapshot.academicSummary?.grade||snapshot.academicSummary?.overallGrade||snapshot.academicSummary?.classification||''),'{{Issue_Date}}':String(issued),'{{Certificate_ID}}':certificateId,'{{Serial_Number}}':String(certificate.certificateNo),'{{Completion_Date}}':String(snapshot.completionDate||issued),'{{Intake}}':String(snapshot.intakeLabel||snapshot.intake||''),'{{National_ID}}':String(snapshot.nationalId||''),'{{Course_Duration}}':String(snapshot.courseDuration||''),'{{QRCode}}':'','{{Principal_Signature}}':'','{{Institution_Seal}}':''};
 const base44Body=Object.entries(base44Values).reduce((out,[field,value])=>out.split(field).join(value),String(t.bodyText||''));
 const base44BodyHtml=base44Body?esc(base44Body).split(String.fromCharCode(10)).join('<br>'):'';
 const serial=esc(certificate.certificateNo);
 const certId=esc(certificateId);
 const savedLayout=(()=>{try{return typeof t.layout==='string'?JSON.parse(t.layout):(t.layout||{});}catch{return {};}})();
 const layout=savedLayout&&typeof savedLayout==='object'?savedLayout:{};
 const layoutNum=(value:any,fallback:number)=>Number.isFinite(Number(value))?Number(value):fallback;
 const mm=(value:any,fallback:number)=>layoutNum(value,fallback).toFixed(2)+'mm';
 const layoutImage=(url:string,box:any,alt:string)=>url&&box?'<img class="layout-art" src="'+esc(url)+'" alt="'+esc(alt)+'" style="left:calc('+mm(box.x,0)+' - 9mm);top:calc('+mm(box.y,0)+' - 9mm);width:'+mm(box.w,32)+';height:'+mm(box.h,box.w||32)+';object-fit:contain">':'';
 const positionedArtwork=layoutImage(t.badgeUrl||'',layout.badge,'Award badge')+layoutImage(t.logoUrl||'',layout.logo,'Navstar logo');
 const serialLayout=layout.serial||null,certIdLayout=layout.certId||null;
 const positionedSerial=serialLayout?'<div class="layout-meta" style="right:calc('+mm(297-layoutNum(serialLayout.rightX,246),51)+' - 9mm);top:calc('+mm(serialLayout.y,59)+' - 9mm)">SERIAL: '+serial+'</div>':'';
 const positionedCertId=certIdLayout?'<div class="layout-meta certid-layout" style="left:calc('+mm(certIdLayout.x,143)+' - 9mm);right:calc('+mm(297-layoutNum(certIdLayout.rightX,250),47)+' - 9mm);top:calc('+mm(certIdLayout.y,191.2)+' - 9mm)">CERT ID: '+certId+'</div>':'';
 const page1Watermark=layout.page1Watermark||{},page2Watermark=layout.page2Watermark||{};
 const page2Modules=layout.page2Modules||{};
 const backContentStyle=page2Modules.x!==undefined||page2Modules.y!==undefined?'position:absolute;left:calc('+mm(page2Modules.x,40.5)+' - 8mm);top:calc('+mm(page2Modules.y,43)+' - 8mm);width:calc(100% - '+mm(layoutNum(page2Modules.x,40.5)*2,81)+' + 16mm);padding:0;':'';
 const packageNames=rows.map(r=>esc(r.title||r.moduleTitle||'')).filter(Boolean).join(', ');
 const resultsRows=rows.map((r:any)=>'<tr><td>'+esc(r.code||r.moduleCode||'—')+'</td><td>'+esc(r.title||r.moduleTitle||'—')+'</td><td>'+esc(r.classification||r.remarks||'—')+'</td><td>'+esc(r.grade||'—')+'</td></tr>').join('');
 const gradingRows=grades.map((g:any)=>'<tr><td>'+esc(g.remarks||g.classification||g.label||'—')+'</td><td>'+esc(g.grade||'—')+'</td><td>'+esc(g.min??g.minimum??'—')+'% - '+esc(g.max??g.maximum??'—')+'%</td></tr>').join('');
 const generated=new Date().toLocaleString('en-GB',{timeZone:'Africa/Nairobi',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
 const primary=esc(t.primaryColor||'#19345f'),gold=esc(t.accentColor||'#b89548');
 const pageOrientation=t.orientation==='portrait'?'portrait':'landscape';
 const pageWidth=pageOrientation==='portrait'?'210mm':'297mm',pageHeight=pageOrientation==='portrait'?'297mm':'210mm';
 const renderDesign=()=>{
  const design=t.design;if(!design||!Array.isArray(design.elements))return '';
  const W=design.orientation==='portrait'?794:1123,H=design.orientation==='portrait'?1123:794;
  const replace=(value:string)=>value.replace(/\{\{\s*(studentName|courseTitle|certificateNo|issueDate)\s*\}\}/g,(_m,key)=>({studentName:String(name),courseTitle:String(course),certificateNo:String(certificate.certificateNo),issueDate:String(issued)}[key]||''));
  const nodes=design.elements.map((el:any)=>{
   const x=Number(el.x)||0,y=Number(el.y)||0,w=Math.max(1,Number(el.w)||100),h=Math.max(1,Number(el.h)||40);
   if(el.kind==='text')return '<text x="'+(el.align==='left'?x:el.align==='right'?x+w:x+w/2)+'" y="'+(y+(Number(el.fontSize)||22))+'" text-anchor="'+(el.align||'center')+'" font-family="'+esc(el.fontFamily||'Georgia,serif')+'" font-size="'+(Number(el.fontSize)||22)+'" font-weight="'+(el.bold?'700':'400')+'" fill="'+esc(el.color||'#17243a')+'">'+esc(replace(String(el.text||'')))+'</text>';
   if(el.kind==='rect')return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+esc(el.fill||'none')+'" stroke="'+esc(el.stroke||'#b89548')+'" stroke-width="'+(Number(el.strokeWidth)||2)+'"/>';
   if(el.kind==='ellipse')return '<ellipse cx="'+(x+w/2)+'" cy="'+(y+h/2)+'" rx="'+(w/2)+'" ry="'+(h/2)+'" fill="'+esc(el.fill||'none')+'" stroke="'+esc(el.stroke||'#b89548')+'" stroke-width="'+(Number(el.strokeWidth)||2)+'"/>';
   if(el.kind==='line')return '<line x1="'+x+'" y1="'+(y+h/2)+'" x2="'+(x+w)+'" y2="'+(y+h/2)+'" stroke="'+esc(el.stroke||'#17243a')+'" stroke-width="'+(Number(el.strokeWidth)||3)+'"/>';
   if(el.kind==='image'&&el.src){const imageUrl=String(el.src).startsWith('http')?String(el.src):origin+String(el.src);return '<image href="'+esc(imageUrl)+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet"/>';}
   return '';
  }).join('');
  const bg=design.background||t.backgroundUrl||'';
  const bgUrl=bg.startsWith('http')?bg:origin+bg;const bgNode=bg.startsWith('/api/media/')||bg.startsWith('http')?'<image href="'+esc(bgUrl)+'" x="0" y="0" width="'+W+'" height="'+H+'" preserveAspectRatio="xMidYMid slice"/>':'<rect width="100%" height="100%" fill="'+esc(bg||'#fffdf5')+'"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+bgNode+'<rect x="5" y="5" width="'+(W-10)+'" height="'+(H-10)+'" fill="none" stroke="'+esc(t.accentColor||'#b89548')+'" stroke-width="8"/>'+nodes+'</svg>';
  return 'url("data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg)+'") center/100% 100% no-repeat';
 };
 const frontBackground=renderDesign()|| (t.backgroundUrl?'url("'+esc(t.backgroundUrl)+'") center/100% 100% no-repeat':'linear-gradient(135deg,rgba(255,255,247,.98),rgba(239,249,244,.96))');
 const contact='navstardigitalhub@gmail.com | +254 (0) 797 688 576 | +254 (0) 706 637 485 | NAVSTAR DIGITAL HUB, Bungoma, Kenya';
 const w=window.open('','_blank','width=1200,height=900');if(!w){onBlocked();return;}
 w.document.open();
 w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Certificate - ${serial}</title><style>
 @page{size:A4 ${pageOrientation};margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#17243a;font-family:Georgia,'Times New Roman',serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .page{width:${pageWidth};height:${pageHeight};position:relative;overflow:hidden;page-break-after:always;break-after:page;padding:8mm;background:#071b35}
 .page:last-child{page-break-after:auto;break-after:auto}
 .circuit{position:absolute;inset:0;background-color:#061a34;background-image:radial-gradient(circle at 12% 18%,#40d8ee 0 1px,transparent 2px),radial-gradient(circle at 88% 22%,#40d8ee 0 1px,transparent 2px),radial-gradient(circle at 20% 84%,#40d8ee 0 1px,transparent 2px),repeating-linear-gradient(135deg,transparent 0 18px,rgba(24,185,218,.2) 19px 20px,transparent 21px 34px),repeating-linear-gradient(45deg,transparent 0 30px,rgba(24,185,218,.13) 31px 32px,transparent 33px 52px)}
 .certificate{position:absolute;inset:9mm;border:${t.borderStyle==='none'?'none':(t.borderStyle==='double'?'5px double ':'3px solid ')+gold};border-radius:12mm;background:${frontBackground};box-shadow:inset 0 0 0 2px #fff,inset 0 0 0 5px #d9c58d,inset 0 0 0 8px #fff;overflow:hidden}
 .certificate:before{content:"";position:absolute;inset:5mm;border:1px solid #b89b59;border-radius:8mm;pointer-events:none}
 .ornament{position:absolute;width:42mm;height:42mm;opacity:.9;color:#c6a45d}.ornament.tl{top:3mm;left:3mm}.ornament.tr{top:3mm;right:3mm;transform:scaleX(-1)}.ornament.bl{bottom:3mm;left:3mm;transform:scaleY(-1)}.ornament.br{bottom:3mm;right:3mm;transform:scale(-1)}
 .ornament svg{width:100%;height:100%}
 .layout-art{position:absolute;z-index:4;max-width:none;max-height:none;pointer-events:none}
 .layout-meta{position:absolute;z-index:5;white-space:nowrap;font:bold 8pt Georgia,serif;color:#17243a}
 .certid-layout{text-align:center}
 .watermark{position:absolute;left:calc(50% + ${mm(page1Watermark.dx,0)});top:calc(54% + ${mm(page1Watermark.dy,0)});transform:translate(-50%,-50%);width:${mm(page1Watermark.w,70)};height:auto;opacity:${layoutNum(page1Watermark.opacity,.19)}}
 .inner{position:relative;z-index:2;height:100%;padding:9mm 25mm 7mm;text-align:center;display:flex;flex-direction:column;align-items:center}
 .headrow{width:100%;display:grid;grid-template-columns:1fr 1.5fr 1fr;align-items:center;min-height:25mm}
 .medal{width:25mm;height:25mm;border-radius:50%;margin:auto;background:radial-gradient(circle,#f7e4a7 0 48%,#b58c34 50% 57%,#8c2020 60% 66%,transparent 68%);position:relative;display:grid;place-items:center;color:#8a601c;font-size:18pt}
 .medal:after,.medal:before{content:"";position:absolute;top:20mm;width:8mm;height:16mm;background:linear-gradient(90deg,#7d111b,#d23c3c,#7d111b);z-index:-1;transform:rotate(12deg)}
 .medal:before{left:4mm;transform:rotate(14deg)}.medal:after{right:4mm;transform:rotate(-14deg)}
 .badge{max-width:25mm;max-height:27mm;object-fit:contain;margin:auto}.logo{max-width:42mm;max-height:22mm;object-fit:contain;margin:auto}
 .brand{font:700 8pt Arial,sans-serif;letter-spacing:1.8pt;color:${primary};margin-top:1mm}.serial{font:bold 8pt Georgia;color:#18243a;margin-top:1mm}
 h1{font-size:25pt;font-style:italic;color:#b52b35;margin:1mm 0 0}.of{font:bold 11pt Arial;margin:0 0 3mm;color:#111}
 .proud{font-size:11pt;margin:1mm 0 2mm}.student{font-size:21pt;font-weight:bold;font-style:italic;color:${primary};border-bottom:1px solid #1b3558;min-width:100mm;padding:0 12mm 2mm;margin:0 0 3mm}
 .bodycopy{font-family:${esc(t.fontFamily||'Georgia,serif')};font-size:10.5pt;line-height:1.35;max-width:225mm;margin:1mm auto}.packages{font-size:9.5pt;font-weight:bold;line-height:1.25;max-width:225mm;margin:2mm auto}
 .award{font-size:10pt;line-height:1.3;max-width:225mm;text-align:left;margin:5mm auto 0}.award b{text-decoration:underline}.awarded{text-align:left;width:100%;font-size:10pt;margin-top:1mm}
 .signature-row{width:100%;display:grid;grid-template-columns:1fr 35mm 1fr;align-items:end;gap:8mm;margin-top:auto;padding:0 10mm 1mm}
 .sign{text-align:left;font:8pt Arial,sans-serif}.sign.right{text-align:right}.sign strong{letter-spacing:2pt}.line{border-top:1px solid #25344a;margin:7mm 0 1mm}.sign small{font-size:7.5pt}.seal{width:24mm;height:24mm;object-fit:contain;margin:auto}.seal-fallback{border:2px solid #9d7940;border-radius:50%;display:grid;place-content:center;text-align:center;font:6pt Arial;color:#765a2b;transform:rotate(-12deg)}
 .certid{font:bold 8pt Georgia;margin-top:1mm}.qr{width:24mm;height:24mm;object-fit:contain;display:block;margin:0 auto}.rightmeta{text-align:center;font:7pt Arial;line-height:1.3}
 .back{background:#fff;padding:16mm 16mm 10mm;color:#17243a}.back:after{content:'';position:absolute;left:calc(50% + ${mm(page2Watermark.dx,8)});top:calc(50% + ${mm(page2Watermark.dy,24.44)});transform:translate(-50%,-50%);width:${mm(page2Watermark.w,140)};height:100%;background-image:url('${esc(t.background2Url||'')}');background-position:center;background-repeat:no-repeat;background-size:contain;opacity:${layoutNum(page2Watermark.opacity,.13)};pointer-events:none}.back:before{content:"";position:absolute;inset:8mm;border:2px solid ${primary};border-bottom:3px solid ${gold};pointer-events:none}
 .backhead{position:relative;display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid ${primary};padding-bottom:3mm}.backhead h2{font:800 17pt Arial;color:#247d5b;margin:0}.backhead small{font:8pt Arial;text-align:right}
 .backwater{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);width:110mm;opacity:.08}
 .backcontent{position:relative;z-index:1;text-align:center;padding:10mm 20mm 0}.backcontent h3{font:bold 13pt Arial;color:${primary};margin:0 0 5mm}.identity{font:9pt Arial;margin-bottom:6mm}
 table{border-collapse:collapse;width:100%;font:8.5pt Arial;background:rgba(255,255,255,.86);margin:0 auto 7mm}th{background:${primary};color:#fff;text-align:left;padding:3mm 2mm;border-bottom:2px solid ${gold}}td{padding:2.5mm 2mm;border:1px solid #cbd3dd}tbody tr:nth-child(even){background:#f0f3f8}.results th:first-child,.results td:first-child{text-align:center;width:20mm}.results th:last-child,.results td:last-child{text-align:center;width:22mm}.mean{font:bold 9pt Arial;margin:2mm 0 6mm}.grading{width:75%;font-size:8pt}.grading th,.grading td{text-align:center;padding:2mm}.verify-note{font:8pt Arial;margin-top:5mm}.contact{font:bold 8pt Arial;margin-top:4mm}
 @media screen{body{background:#d8dee8}.page{margin:8mm auto;box-shadow:0 3px 24px #0003}}
 </style></head><body>
 <section class="page"><div class="circuit"></div><div class="certificate">
 <div class="ornament tl"><svg viewBox="0 0 160 160" fill="none" stroke="#b99854" stroke-width="4"><path d="M8 150C10 85 30 20 94 8c22-4 43 6 50 25-23-12-40-4-48 11 22-6 38 4 43 21-18-8-34-2-40 12 22-2 32 10 28 27-13-10-27-8-36 4-8 17-20 26-37 25 12-13 12-26 0-34-12 15-28 22-46 18 18-9 25-23 20-38-8 15-20 22-36 18 19-19 21-38 16-58Z"/><path d="M20 140c22-25 38-48 53-80M42 108c-4-20 2-34 19-43M58 82c18 2 28-7 34-22M31 127c-1-16-10-26-24-30M78 56c-1-17 7-29 21-37" stroke-width="2"/></svg></div>
 <div class="ornament tr"><svg viewBox="0 0 160 160" fill="none" stroke="#b99854" stroke-width="4"><path d="M8 150C10 85 30 20 94 8c22-4 43 6 50 25-23-12-40-4-48 11 22-6 38 4 43 21-18-8-34-2-40 12 22-2 32 10 28 27-13-10-27-8-36 4-8 17-20 26-37 25 12-13 12-26 0-34-12 15-28 22-46 18 18-9 25-23 20-38-8 15-20 22-36 18 19-19 21-38 16-58Z"/><path d="M20 140c22-25 38-48 53-80M42 108c-4-20 2-34 19-43M58 82c18 2 28-7 34-22M31 127c-1-16-10-26-24-30M78 56c-1-17 7-29 21-37" stroke-width="2"/></svg></div>
 <div class="ornament bl"><svg viewBox="0 0 160 160" fill="none" stroke="#b99854" stroke-width="4"><path d="M8 150C10 85 30 20 94 8c22-4 43 6 50 25-23-12-40-4-48 11 22-6 38 4 43 21-18-8-34-2-40 12 22-2 32 10 28 27-13-10-27-8-36 4-8 17-20 26-37 25 12-13 12-26 0-34-12 15-28 22-46 18 18-9 25-23 20-38-8 15-20 22-36 18 19-19 21-38 16-58Z"/><path d="M20 140c22-25 38-48 53-80M42 108c-4-20 2-34 19-43M58 82c18 2 28-7 34-22M31 127c-1-16-10-26-24-30M78 56c-1-17 7-29 21-37" stroke-width="2"/></svg></div>
 <div class="ornament br"><svg viewBox="0 0 160 160" fill="none" stroke="#b99854" stroke-width="4"><path d="M8 150C10 85 30 20 94 8c22-4 43 6 50 25-23-12-40-4-48 11 22-6 38 4 43 21-18-8-34-2-40 12 22-2 32 10 28 27-13-10-27-8-36 4-8 17-20 26-37 25 12-13 12-26 0-34-12 15-28 22-46 18 18-9 25-23 20-38-8 15-20 22-36 18 19-19 21-38 16-58Z"/><path d="M20 140c22-25 38-48 53-80M42 108c-4-20 2-34 19-43M58 82c18 2 28-7 34-22M31 127c-1-16-10-26-24-30M78 56c-1-17 7-29 21-37" stroke-width="2"/></svg></div>
 <img class="watermark" src="${esc(t.logoUrl||"")}" alt="Navstar watermark">
 <div class="inner">${positionedArtwork}${positionedSerial}${positionedCertId}<div class="headrow">${layout.badge||layout.logo||layout.serial?'<div></div><div></div><div><div class="brand">NAVSTAR DIGITAL HUB</div><div class="brand">HOME OF TECHNOCRATS</div></div>':'<div>'+badge+'</div><div>'+logo+'<div class="serial">SERIAL: '+serial+'</div></div><div><div class="brand">NAVSTAR DIGITAL HUB</div><div class="brand">HOME OF TECHNOCRATS</div></div>'}</div>
 <h1>${esc(t.heading||'Certificate')}</h1><div class="of">— ${esc(t.certificateType||'Completion')} —</div><p class="proud">${base44BodyHtml?'':'This is to proudly certify that'}</p><div class="student">${esc(name)}</div>
 <p class="bodycopy">${base44BodyHtml||('has successfully completed the course in <b>'+esc(course)+'</b>'+(rows.length?', covering the following packages:':'.'))}</p>
 ${rows.length?'<p class="packages">'+packageNames+'.</p>':''}
 <div class="award">The candidate has demonstrated competence and achieved a Grade of <b>${overall||'—'} ${grade?'('+grade+')':''}</b> and is hereby awarded this Craft Certificate in recognition of outstanding performance and dedication to digital literacy.</div>
 <div class="awarded">Awarded on: &nbsp;<b>${issued}</b></div>
 <div class="signature-row">${t.showSignatures===false?'':'<div class="sign"><strong>ADMINISTRATOR</strong>'+signature+'<div class="line"></div><small>Signature:</small><div class="line" style="margin-top:3mm"></div><small>Date: '+issued+'</small></div>'}<div class="rightmeta">${qr}<div class="certid">CERT ID: ${certId}</div>${t.showSeal===false?'':seal}</div>${t.showSignatures===false?'':'<div class="sign right"><strong>PRINCIPAL</strong><div class="line"></div><small>Signature:</small><div class="line" style="margin-top:3mm"></div><small>Date: '+issued+'</small></div>'}</div>
 </div></div></section>
 <section class="page back"><div class="backhead"><h2>VERIFIED RESULTS</h2><small>DATE GENERATED: ${esc(generated)} (Africa/Nairobi)<br>Results verified against the institution grading system</small></div>
 <svg class="backwater" viewBox="0 0 300 220" fill="#52677a"><rect x="55" y="20" width="190" height="125" rx="7"/><rect x="65" y="30" width="170" height="105" fill="#dbe5e9"/><path d="M25 155h250l-25 18H50zM130 175h40v14h-40zM105 190h90v8h-90z"/></svg>
 <div class="backcontent" style="${backContentStyle}"><div class="identity"><b>GRADUATE:</b> ${esc(name)} &nbsp;&nbsp; <b>COURSE:</b> ${esc(course)} &nbsp;&nbsp; <b>CERTIFICATE:</b> ${serial}</div>
 <table class="results"><thead><tr><th>MODULE CODE</th><th>MODULE TITLE</th><th>CLASSIFICATION</th><th>GRADE</th></tr></thead><tbody>${resultsRows}<tr><td><b>MEAN</b></td><td><b>OVERALL AWARD</b></td><td><b>${overall||'—'}</b></td><td><b>${grade||'—'}</b></td></tr></tbody></table>
 <p class="mean">MEAN: ${meanText}</p><h3>GRADING SYSTEM</h3><table class="grading"><thead><tr><th>GRADE CLASSIFICATION</th><th>ABBREVIATIONS</th><th>PERCENTAGE RANGE</th></tr></thead><tbody>${gradingRows||'<tr><td colspan="3">Official grading scale not available in this certificate snapshot.</td></tr>'}</tbody></table>
 <h3>Certificate Verification</h3><p class="verify-note">Scan the QR code on this certificate, visit the link to verify authenticity and view performance details online. Use the Certificate ID and Verification Code for confirmation.</p>
 <p class="contact">${contact}</p><p class="verify-note">Verification code: ${esc(certificate.publicToken)}</p></div></section>
 <script>window.onload=()=>{const imgs=[...document.images];Promise.all(imgs.map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=r;i.onerror=r}))).then(()=>setTimeout(()=>window.print(),350));};</script></body></html>`);
 w.document.close();
}
