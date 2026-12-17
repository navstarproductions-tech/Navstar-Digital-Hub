import { error, isSameOrigin, json, normalizePhone, readJson, safeString, uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';

const digest = async value => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
};
const makeCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const makeToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const normalizeIdentity = value => safeString(value, 80).replace(/\s+/g, '').toUpperCase();

async function getRules(DB) {
  const row = await DB.prepare("SELECT value FROM system_state WHERE key='admin-configuration'").first();
  try { return JSON.parse(row?.value || '{}')['enrollment-settings'] || {}; } catch { return {}; }
}
function validateIdentity(type, number, rules) {
  if (!['national-id','maisha-card','birth-certificate','passport'].includes(type)) return 'Select a supported identity document.';
  if (rules[type.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) + 'Enabled'] === false) return 'This identity document type is currently disabled. Select another document.';
  if (type === 'national-id' || type === 'maisha-card') {
    const prefix = type === 'national-id' ? 'nationalId' : 'maishaCard';
    const min = Number(rules[prefix + 'MinDigits'] ?? (type === 'national-id' ? 6 : 8));
    const max = Number(rules[prefix + 'MaxDigits'] ?? (type === 'national-id' ? 8 : 9));
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > 30) return 'The identity document digit range is not configured correctly. Contact Navstar Admissions.';
    if (!/^\d+$/.test(number) || number.length < min || number.length > max) return `The ${type.replace(/-/g,' ')} number must contain ${min}–${max} digits.`;
  } else if (!/^[A-Z0-9]+$/.test(number)) {
    return `Enter a valid ${type.replace(/-/g,' ')} number using letters and numbers only.`;
  }
  return '';
}
async function sendCodes(env, email, phone) {
  const emailOtp = makeCode(), smsOtp = makeCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE enrollment_application_otps SET consumed_at=datetime('now') WHERE email=? AND phone=? AND consumed_at IS NULL").bind(email, phone).run();
  await env.DB.prepare('INSERT INTO enrollment_application_otps (id,email,phone,otp_hash,sms_otp_hash,expires_at) VALUES (?,?,?,?,?,?)')
    .bind(uuid(), email, phone, await digest(emailOtp), await digest(smsOtp), expiresAt).run();
  const mail = fetch('https://api.resend.com/emails', {
    method:'POST', headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:'Verify your Navstar student identity',
      text:`Your Navstar identity verification code is ${emailOtp}. It expires in 10 minutes. Do not share it.`,
      html:`<div style="font-family:Arial;background:#f1f5f9;padding:24px"><div style="max-width:520px;margin:auto;background:white;padding:28px;border-radius:14px"><b style="color:#1e3a8a">NAVSTAR DIGITAL HUB · HOME OF TECHNOCRATS</b><h2>Identity verification</h2><p>Use this one-time code to confirm access to your existing student record.</p><div style="font-size:32px;letter-spacing:8px;color:#1e40af;font-weight:bold">${emailOtp}</div><p>Expires in 10 minutes. Never share this code.</p></div></div>`})
  });
  const smsBody = new URLSearchParams({username:env.AT_USERNAME,to:phone.startsWith('+')?phone:'+'+phone,message:`Navstar identity verification code: ${smsOtp}. Expires in 10 minutes. Do not share it.`});
  if(env.AT_SENDER_ID)smsBody.set('from',env.AT_SENDER_ID);
  const sms = fetch('https://api.africastalking.com/version1/messaging',{method:'POST',headers:{apiKey:env.AT_API_KEY,Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:smsBody.toString()});
  const [mailResult,smsResult]=await Promise.allSettled([mail,sms]);
  const mailOk=mailResult.status==='fulfilled'&&mailResult.value.ok;
  const payload=smsResult.status==='fulfilled'?await smsResult.value.json().catch(()=>null):null;
  const recipients=payload?.SMSMessageData?.Recipients||[];
  const smsOk=smsResult.status==='fulfilled'&&smsResult.value.ok&&recipients.some(item=>['Success','Sent','Queued'].includes(String(item.status||''))||[100,101,102].includes(Number(item.statusCode)));
  if(!mailOk||!smsOk){
    await env.DB.prepare("UPDATE enrollment_application_otps SET consumed_at=datetime('now') WHERE email=? AND phone=? AND otp_hash=?").bind(email,phone,await digest(emailOtp)).run();
    throw new Error('We could not deliver verification codes to the registered email and phone. Contact Navstar Admissions.');
  }
}

export async function onRequestPost({request,env}) {
  if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
  if(!env.DB)return error('Admissions service is not configured.',503);
  if(await rateLimited(env.DB,request,'enrollment-identity-check',{maximum:5,minutes:15}))return error('Too many identity checks. Wait and try again.',429);
  let body;try{body=await readJson(request,4096);}catch{return error('Enter valid identity details.');}
  const action=safeString(body.action,16)||'check';
  const courseId=safeString(body.courseId,80);
  const identityType=safeString(body.identityType,30);
  const identityNumber=normalizeIdentity(body.identityNumber);
  const rules=await getRules(env.DB);
  const validation=validateIdentity(identityType,identityNumber,rules);
  if(validation)return error(validation);
  const course=await env.DB.prepare('SELECT id,title FROM courses WHERE id=? AND status=?').bind(courseId,'active').first();
  if(!course)return error('The selected course is not available.',404);
  const match=await env.DB.prepare(`SELECT e.id,e.full_name,e.email,COALESCE(NULLIF(e.phone,''),p.phone) AS phone,e.date_of_birth,e.identity_type,e.identity_number,e.gender,e.nationality,
    e.study_mode,e.education_level,e.preferred_intake,e.experience,e.county,e.sub_county,e.ward,e.location,e.sub_location,
    e.emergency_contact_name,e.emergency_contact_phone,e.emergency_contact_relationship,e.support_needs,e.application_details_json
    FROM enrollments e LEFT JOIN users u ON lower(u.email)=lower(e.email) LEFT JOIN user_profiles p ON p.user_id=u.id
    WHERE ((e.identity_type=? AND upper(replace(e.identity_number,' ',''))=?) OR (?='national-id' AND upper(replace(COALESCE(p.national_id,''),' ',''))=?))
    ORDER BY e.created_at DESC LIMIT 1`)
    .bind(identityType,identityNumber,identityType,identityNumber).first();
  if(!match)return json({found:false,canContinue:true,message:'No matching Navstar student record was found. You can continue with a new application.'});
  const registeredPhone=normalizePhone(match.phone);
  const suppliedPhone=normalizePhone(body.phone);
  const phoneDigits=Number(rules.phoneDigits||10);
  const rawPhoneDigits=String(body.phone||'').replace(/\D/g,'');
  if(!Number.isInteger(phoneDigits)||phoneDigits<9||phoneDigits>15||![phoneDigits-1,phoneDigits,phoneDigits+2].includes(rawPhoneDigits.length))return error('Enter a valid mobile number using the configured digit length.');
  if(!registeredPhone||registeredPhone!==suppliedPhone){
    return json({found:true,phoneMismatch:true,canContinue:false,message:'A Navstar record matches this identity, but the phone number does not match the registered number. For your protection, no student details have been displayed. Contact Admissions to verify your identity and request a phone-number update.'});
  }
  if(action==='check'){
    if(!env.RESEND_API_KEY||!env.MAIL_FROM||!env.AT_USERNAME||!env.AT_API_KEY)return error('Identity verification delivery is not configured. Contact Navstar Admissions.',503);
    try{await sendCodes(env,String(match.email||'').trim().toLowerCase(),registeredPhone);}catch(cause){return error(cause instanceof Error?cause.message:'Verification delivery failed.',502);}
    return json({found:true,verificationRequired:true,message:'We found an existing student record. Separate verification codes have been sent to the registered email and phone. Verify both to securely load your existing details.'});
  }
  if(action!=='verify')return error('Unsupported identity-check action.');
  const emailOtp=safeString(body.emailOtp,6),smsOtp=safeString(body.smsOtp,6);
  const email=String(match.email||'').trim().toLowerCase();
  if(!/^\d{6}$/.test(emailOtp)||!/^\d{6}$/.test(smsOtp))return error('Enter both six-digit verification codes.');
  const otp=await env.DB.prepare(`SELECT id,otp_hash,sms_otp_hash,attempts,expires_at FROM enrollment_application_otps
    WHERE email=? AND phone=? AND consumed_at IS NULL AND verified_at IS NULL ORDER BY created_at DESC LIMIT 1`).bind(email,registeredPhone).first();
  if(!otp||Number(otp.attempts)>=5||Date.parse(otp.expires_at)<=Date.now())return error('The verification codes have expired. Start the identity check again.',400);
  if(await digest(emailOtp)!==otp.otp_hash||await digest(smsOtp)!==otp.sms_otp_hash){
    await env.DB.prepare('UPDATE enrollment_application_otps SET attempts=attempts+1 WHERE id=?').bind(otp.id).run();
    return error('The verification codes are incorrect.',400);
  }
  const activeRows=await env.DB.prepare(`SELECT e.course_id,c.title,MAX(e.status) AS status FROM enrollments e
    JOIN courses c ON c.id=e.course_id LEFT JOIN users u ON lower(u.email)=lower(e.email) LEFT JOIN user_profiles p ON p.user_id=u.id
    WHERE ((e.identity_type=? AND upper(replace(e.identity_number,' ',''))=?) OR (?='national-id' AND upper(replace(COALESCE(p.national_id,''),' ',''))=?))
      AND lower(e.status) IN ('submitted','under_review','accepted')
    GROUP BY e.course_id,c.title`).bind(identityType,identityNumber,identityType,identityNumber).all();
  const activeCourses=activeRows.results||[];
  const sameCourse=activeCourses.some(item=>item.course_id===course.id);
  const maximum=Number(rules.maximumCourses||2);
  if(rules.blockDuplicateCourseApplications!==false&&sameCourse)return error(`You already have an application or active record for ${course.title}. Sign in to your existing Student Portal instead of submitting a duplicate.`,409);
  if(Number.isInteger(maximum)&&maximum>0&&activeCourses.length>=maximum)return error(`Your existing record has reached Navstar's configured maximum of ${maximum} active course(s). Contact Admissions if you need assistance.`,409);
  const token=makeToken();
  await env.DB.prepare('UPDATE enrollment_application_otps SET verified_at=?,verification_token_hash=? WHERE id=? AND consumed_at IS NULL')
    .bind(new Date().toISOString(),await digest(token),otp.id).run();
  let saved={};try{saved=JSON.parse(match.application_details_json||'{}');}catch{}
  const prefill={
    fullName:match.full_name||saved.fullName||'',personalFullName:saved.personalFullName||saved.fullName||match.full_name||'',idNameAsPerDocument:saved.idNameAsPerDocument||match.full_name||saved.fullName||'',email,phone:registeredPhone,dateOfBirth:match.date_of_birth||saved.dateOfBirth||'',
    identityType,identityNumber,gender:match.gender||saved.gender||'',nationality:match.nationality||saved.nationality||'Kenyan',studyMode:match.study_mode||saved.studyMode||'',educationLevel:match.education_level||saved.educationLevel||'',
    province:saved.province||'',street:saved.street||'',postalCode:saved.postalCode||'',
    county:match.county||saved.county||'',subCounty:match.sub_county||saved.subCounty||'',ward:match.ward||saved.ward||'',
    location:match.location||saved.location||'',subLocation:match.sub_location||saved.subLocation||'',division:saved.division||'',
    emergencyContactName:match.emergency_contact_name||saved.emergencyContactName||'',
    emergencyContactPhone:match.emergency_contact_phone||saved.emergencyContactPhone||'',
    emergencyContactRelationship:match.emergency_contact_relationship||saved.emergencyContactRelationship||'',
    supportNeeds:match.support_needs||saved.supportNeeds||'',
    religion:saved.religion||'',ethnicity:saved.ethnicity||'',
    educationYearCompleted:saved.educationYearCompleted||'',currentStatus:saved.currentStatus||'',
    parentsStatus:saved.parentsStatus||'',fatherName:saved.fatherName||'',fatherPhone:saved.fatherPhone||'',
    motherName:saved.motherName||'',motherPhone:saved.motherPhone||'',guardianName:saved.guardianName||'',guardianPhone:saved.guardianPhone||'',
    nextOfKinName:saved.nextOfKinName||'',nextOfKinRelationship:saved.nextOfKinRelationship||'',nextOfKinPhone:saved.nextOfKinPhone||'',
    identityDocumentKey:saved.identityDocumentKey||'',passportPhotoKey:saved.passportPhotoKey||'',
    educationDocumentKeys:saved.educationDocumentKeys||'[]'
  };
  return json({verified:true,verificationToken:token,prefill,activeCourses:activeCourses.map(item=>({courseId:item.course_id,title:item.title,status:item.status})),message:'Identity verified. Your existing details have been loaded. Review them, complete any missing fields, accept the rules and continue to payment.'});
}
