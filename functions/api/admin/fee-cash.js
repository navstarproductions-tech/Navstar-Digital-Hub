import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';

export async function onRequestPost({request,env}) {
  if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
  if(!env.DB)return error('Fee collection database is not configured.',503);
  const access=await requireRole(request,env,['admin','finance','admissions','principal']);
  if(access.response)return access.response;
  let body;try{body=await readJson(request,4096);}catch{return error('Invalid cash collection request.');}
  const enrollmentId=safeString(body.enrollmentId,80),amount=Number(body.amount),phone=safeString(body.phone,30),note=safeString(body.note,300);
  if(!enrollmentId||!Number.isSafeInteger(amount)||amount<1)return error('Select a learner and enter a valid whole-shilling amount.');
  const enrollment=await env.DB.prepare(`SELECT e.id,e.full_name,e.email,e.display_ref,e.status,c.title AS course_title,
    COALESCE((SELECT SUM(efi.amount) FROM enrollment_fee_items efi WHERE efi.enrollment_id=e.id),c.price,0) AS total_due,
    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.purpose='enrollment' AND p.reference_id=e.id AND p.status='paid'),0)
    +COALESCE((SELECT SUM(t.amount) FROM mpesa_c2b_transactions t WHERE t.bill_reference=e.display_ref),0) AS total_paid,
    COALESCE((SELECT SUM(sa.amount) FROM scholarship_awards sa WHERE sa.enrollment_id=e.id AND sa.status='awarded'),0) AS awarded_amount
    FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.id=?`).bind(enrollmentId).first();
  if(!enrollment||enrollment.status!=='accepted')return error('Only an accepted learner enrolment can receive a fee payment.',404);
  const outstanding=Math.max(0,Number(enrollment.total_due||0)-Number(enrollment.total_paid||0)-Number(enrollment.awarded_amount||0));
  if(amount>outstanding)return error('The amount exceeds the learner outstanding balance of KSh '+outstanding.toLocaleString('en-KE')+'.',409);
  await env.DB.prepare("INSERT OR IGNORE INTO reference_sequences(prefix,next_value) VALUES('PAY',1)").run();
  const sequence=await env.DB.prepare("UPDATE reference_sequences SET next_value=next_value+1 WHERE prefix='PAY' RETURNING next_value-1 AS issued").first();
  if(!sequence?.issued)return error('A receipt number could not be reserved. Please retry.',503);
  const receiptNumber='PAY-'+String(sequence.issued).padStart(6,'0');
  const paymentId=uuid(),now=new Date().toISOString();
  const description='CASH: received by '+(access.user.name||access.user.email||access.user.id)+(note?' · '+note:'');
  try{
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO payments(id,purpose,reference_id,phone,amount,status,display_reference,result_description,transaction_date,internal_receipt_number,admin_status,admin_reviewed_by,admin_reviewed_at,created_at,updated_at)
        VALUES(?,'enrollment',?, ?,?,'paid',?,?,?,?,'confirmed',?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`)
        .bind(paymentId,enrollmentId,phone||'CASH',amount,enrollment.display_ref||enrollmentId,description,now,receiptNumber,access.user.id,now),
      env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
        .bind(uuid(),access.user.id,'student_fee_cash_collected','payment',paymentId)
    ]);
  }catch(cause){console.error('Cash fee collection failed:',String(cause?.message||cause));return error('Cash payment could not be recorded. No receipt was issued.',503);}
  return json({success:true,paymentId,receiptNumber,amount,remainingBalance:outstanding-amount});
}
