import { error, isSameOrigin, json, readJson, safeString } from '../../_shared/http.js';

const digest=async value=>{const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');};
const normalizePhone=value=>{const digits=String(value||'').replace(/\D/g,'');if(digits.startsWith('254')&&digits.length===12)return digits;if(digits.startsWith('0')&&digits.length===10)return '254'+digits.slice(1);if(digits.length===9)return '254'+digits;return '';};
const formatMoney=value=>'KSh '+Number(value||0).toLocaleString('en-KE',{maximumFractionDigits:2});
const makeAcceptedDocuments=({row,paid,schedule,issuedOn})=>{
 const common='Applicant: '+row.applicantName+'\\nAdmission number: '+(row.admissionNumber||'Pending')+'\\nApplication reference: '+row.applicationReference+'\\nProgramme: '+row.courseTitle+'\\nIntake: '+(row.intake||'As confirmed by Admissions')+'\\nDuration: '+(row.duration||'To be confirmed')+'\\nPublished course fee: '+formatMoney(row.price)+'\\nAdmissions status: ACCEPTED\\nPayment status: '+(row.paymentStatus||'Not confirmed')+'\\nConfirmed payments received: '+formatMoney(paid)+'\\nOutstanding against published course fee: '+formatMoney(Math.max(0,Number(row.price||0)-Number(paid||0)))+'\\n\\n';
 const head='NAVSTAR DIGITAL HUB\\nHOME OF TECHNOCRATS\\n\\n',date='Date: '+issuedOn+'\\nReference: '+row.applicationReference+'\\n\\nDear '+row.applicantName+',\\n\\n',sign='\\n\\nYours faithfully,\\nAdmissions Office\\nNAVSTAR DIGITAL HUB\\nHOME OF TECHNOCRATS\\nP.O. Box 546-50200, Bungoma, Kenya\\n0797 688 576 | 0706 637 485\\nnavstardigitalhub@gmail.com | navstardigitalhub.co.ke';
 return [
 {id:'auto-'+row.id+'-offer',letterType:'offer',subject:'OFFER OF ADMISSION',title:'Offer of Admission',createdAt:issuedOn,source:'automatic',enrollmentId:row.id,body:head+'OFFER OF ADMISSION\\n\\n'+date+'Congratulations. Following the recorded acceptance of your application, Navstar Digital Hub is pleased to offer you a place in the programme below.\\n\\n'+common+'OFFER CONDITIONS\\n1. This offer applies to the programme and intake shown above.\\n2. Keep your admission number and application reference for official communication.\\n3. Review the fee guidance and joining instructions.\\n4. Any course or intake change must be approved by Admissions.\\n5. Keep your Student Portal credentials private.'+sign},
 {id:'auto-'+row.id+'-admission',letterType:'admission',subject:'OFFICIAL ADMISSION LETTER',title:'Official Admission Letter',createdAt:issuedOn,source:'automatic',enrollmentId:row.id,body:head+'OFFICIAL ADMISSION LETTER\\n\\n'+date+'This letter confirms that your application has been accepted and that you have been admitted to the programme stated below.\\n\\n'+common+'REGISTRATION AND ACADEMIC ARRANGEMENTS\\nYour admission number is your institutional reference. Confirm your personal details in the Student Portal. Attend orientation and scheduled training, follow the official timetable and participate in practical programme activities. Contact Admissions promptly if any detail is incorrect.'+sign},
 {id:'auto-'+row.id+'-fees',letterType:'fee_schedule',subject:'COURSE FEE STRUCTURE & PAYMENT STATEMENT',title:'Course Fee Structure & Payment Guidance',createdAt:issuedOn,source:'automatic',enrollmentId:row.id,body:head+'COURSE FEE STRUCTURE & PAYMENT STATEMENT\\n\\n'+date+'This statement summarises the published programme fee and payment information available in the Navstar record at issue.\\n\\n'+common+'PUBLISHED FEE STRUCTURE\\nPublished programme fee: '+formatMoney(row.price)+'\\nConfirmed payments received: '+formatMoney(paid)+'\\nOutstanding against published fee: '+formatMoney(Math.max(0,Number(row.price||0)-Number(paid||0)))+'\\n\\nAPPROVED INSTALMENT ARRANGEMENT\\n'+schedule+'\\n\\nPAYMENT GUIDANCE\\n1. Pay only through official Navstar payment channels.\\n2. Use the correct admission or application reference.\\n3. Failed, pending or submitted payments are not confirmed payments.\\n4. Keep Safaricom confirmations and Navstar receipts.\\n5. Contact Finance if your balance appears incorrect.\\nNo additional charges are included unless separately published and approved. This is fee guidance, not a payment receipt.'+sign},
 {id:'auto-'+row.id+'-joining',letterType:'joining_instructions',subject:'STUDENT JOINING INSTRUCTIONS',title:'Student Joining Instructions',createdAt:issuedOn,source:'automatic',enrollmentId:row.id,body:head+'STUDENT JOINING INSTRUCTIONS\\n\\n'+date+'Welcome to Navstar Digital Hub. Use this guide as you prepare to begin your studies.\\n\\n'+common+'BEFORE TRAINING\\n1. Visit https://navstardigitalhub.co.ke and open the Student Portal.\\n2. Complete secure password setup if you received a one-time setup link. Never share it.\\n3. Review your profile, course, intake, admission number and fee guidance.\\n4. Confirm timetable, orientation, learning mode and reporting arrangements with Admissions.\\n5. Keep this letter and official payment receipts.\\n\\nDURING TRAINING\\nAttend scheduled sessions, participate in practical activities, observe institutional policies and contact your tutor or Academic Office when you need learning support.'+sign}
 ];
};
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Request rejected.',403);
 if(!env.DB)return error('Admissions lookup is temporarily unavailable.',503);
 let body;try{body=await readJson(request,2048)}catch{return error('Enter your National ID and registered phone number.');}
 const nationalId=safeString(body.nationalId,30).replace(/\s/g,'');
 const phone=normalizePhone(body.phone);
 if(!/^\d{6,12}$/.test(nationalId)||!phone)return error('Enter a valid National ID and phone number.');
 const ip=request.headers.get('CF-Connecting-IP')||'unknown',key=await digest(ip);
 const recent=await env.DB.prepare("SELECT COUNT(*) AS total FROM api_rate_limits WHERE scope='public-admissions-lookup' AND key_hash=? AND created_at>=datetime('now','-15 minutes')").bind(key).first();
 if(Number(recent?.total||0)>=12)return error('Too many attempts. Please wait 15 minutes and try again.',429);
 await env.DB.prepare("INSERT INTO api_rate_limits(id,scope,key_hash,created_at) VALUES(?,?,?,datetime('now'))").bind(crypto.randomUUID(),'public-admissions-lookup',key).run();
 const identityFilter="REPLACE(REPLACE(REPLACE(COALESCE(e.identity_number,''),' ',''),'-',''),'/','')";
 const phoneFilter="REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(e.phone,''),'+',''),' ',''),'-',''),'(',''),')','')";
 const validPair=await env.DB.prepare(`SELECT e.id FROM enrollments e WHERE ${identityFilter}=? AND ${phoneFilter} IN (?,?) LIMIT 1`).bind(nationalId,phone,'0'+phone.slice(3)).first();
 if(!validPair)return json({verified:false,message:'We could not match those details. Check that you entered the same National ID and phone number used in your application.'});
 const matches=await env.DB.prepare(`SELECT e.id,e.display_ref AS applicationReference,e.full_name AS applicantName,e.identity_number,e.phone,e.email,e.preferred_intake AS intake,e.status,e.payment_status AS paymentStatus,e.admission_number AS admissionNumber,e.created_at AS appliedAt,c.id AS courseId,c.title AS courseTitle,c.duration,c.price
  FROM enrollments e JOIN courses c ON c.id=e.course_id
  WHERE ${identityFilter}=?
  ORDER BY e.created_at DESC LIMIT 20`).bind(nationalId).all();
 const email=matches.results[0].email;
 const ids=matches.results.map(row=>row.id);
 const letters=[];
 const configRow=await env.DB.prepare("SELECT value FROM system_state WHERE key='admin-configuration'").first();
 let configuration={};try{configuration=JSON.parse(configRow?.value||'{}')}catch{}
 const installmentText=String(configuration['enrollment-settings']?.installmentPlans||'');
 for(const row of matches.results){
  const rows=await env.DB.prepare('SELECT id,letter_type AS letterType,subject,body,created_at AS createdAt FROM enrollment_letters WHERE enrollment_id=? ORDER BY created_at DESC').bind(row.id).all();
  const existing=(rows.results||[]).map(letter=>({...letter,source:'admissions',enrollmentId:row.id}));
  if(String(row.status).toLowerCase()==='accepted'){
   const paidRow=await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS paid_total FROM payments WHERE purpose='enrollment' AND reference_id=? AND status='paid'").bind(row.id).first();
   const planLines=installmentText.split(/\r?\n/).map(line=>line.split('|').map(part=>part.trim())).filter(parts=>parts.length>=3&&(parts[0]===row.courseId||parts[0].toLowerCase()===String(row.courseTitle).toLowerCase()));
   const schedule=planLines.length?planLines.map((parts,index)=>String(index+1)+'. '+parts[1]+' — '+formatMoney(parts[2])+(parts[3]?' · Due '+parts[3]:'')).join('\n'):'No course-specific instalment plan is currently published. Contact Admissions / Finance to confirm approved payment dates.';
   const required=['offer','admission','fee_schedule','joining_instructions'];
   const present=new Set(existing.map(letter=>String(letter.letterType||'').toLowerCase()));
   if(required.some(type=>!present.has(type))){const auto=makeAcceptedDocuments({row,paid:Number(paidRow?.paid_total||0),schedule,issuedOn:new Date().toLocaleDateString('en-KE',{dateStyle:'long',timeZone:'Africa/Nairobi'})});letters.push(...existing,...auto.filter(doc=>!present.has(doc.letterType)));continue;}
  }
  letters.push(...existing);
 }
 const academic=await env.DB.prepare(`SELECT l.id,l.letter_no AS letterNo,l.document_type AS documentType,l.title,l.body,l.issued_at AS issuedAt,c.title AS courseTitle
  FROM student_academic_letters l JOIN users u ON u.id=l.user_id JOIN courses c ON c.id=l.course_id
  WHERE lower(u.email)=lower(?) AND l.status='issued' ORDER BY l.issued_at DESC LIMIT 30`).bind(email).all();
 const safeApplications=await Promise.all(matches.results.map(async row=>{const paid=await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE purpose='enrollment' AND reference_id=? AND status='paid'").bind(row.id).first();const paidAmount=Number(paid?.total||0);return {id:row.id,applicationReference:row.applicationReference,applicantName:row.applicantName,intake:row.intake,status:row.status,paymentStatus:row.paymentStatus,admissionNumber:row.admissionNumber,appliedAt:row.appliedAt,courseId:row.courseId,courseTitle:row.courseTitle,duration:row.duration,price:row.price,paidAmount,balance:Math.max(0,Number(row.price||0)-paidAmount)};}));
 return json({verified:true,applications:safeApplications,letters,academicLetters:academic.results||[]});
}
