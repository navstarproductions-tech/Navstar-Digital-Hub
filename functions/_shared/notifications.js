const EMAIL_ENDPOINT = 'https://api.resend.com/emails';
const TEXTSMS_ENDPOINT = 'https://sms.textsms.co.ke/api/services/sendsms/';
const NAVSTAR_SMS_INTRO = 'Greetings, You are receiving an SMS from Navstar Digital Hub.';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character] || character));
}
function brandedEmail({ subject, message, heading = 'A message from Navstar Digital Hub', preheader = 'Official account and service notification', details = [] }) {
  const safeMessage = escapeHtml(message).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" style="color:#075985;font-weight:700;text-decoration:underline">$1</a>').replace(/\n/g, '<br>');
  const detailRows = Array.isArray(details) && details.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0;border:1px solid #dbe5f0;border-radius:12px;overflow:hidden">${details.map((item,index)=>`<tr style="background:${index%2?'#f8fafc':'#ffffff'}"><td style="padding:11px 13px;color:#64748b;font-size:13px;border-bottom:1px solid #e2e8f0">${escapeHtml(item.label || '')}</td><td align="right" style="padding:11px 13px;color:#0b2d59;font-size:13px;font-weight:700;border-bottom:1px solid #e2e8f0">${escapeHtml(item.value || '')}</td></tr>`).join('')}</table>` : '';
  return { subject, text: message + (details.length ? '\\n\\n' + details.map(item=>`${item.label}: ${item.value}`).join('\\n') : '') + '\\n\\nWarm regards,\\nNavstar Digital Hub\\nStudent Finance & Support Team', html: `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#172b4d"><div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;background:#f1f5f9"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #dbe5f0"><tr><td style="padding:28px;background:linear-gradient(120deg,#061b3b,#0b4387 68%,#087b83);color:#fff"><div style="font-size:22px;font-weight:800;letter-spacing:1px">NAVSTAR DIGITAL HUB</div><div style="margin-top:7px;color:#ffdf83;font-size:11px;font-weight:700;letter-spacing:3px">HOME OF TECHNOCRATS</div><div style="margin-top:12px;color:#dbeafe;font-size:12px;line-height:1.7">Raphael Estates, Room 3 · Opposite Shaban Medical Clinic<br>Off Agorom–Busia Road · 200 m from ACK Nambale Hostels<br>0797 688 576 / 0706 637 485 · navstardigitalhub@gmail.com<br><a href="https://navstardigitalhub.co.ke" style="color:#bfdbfe">https://navstardigitalhub.co.ke</a></div></td></tr><tr><td style="padding:30px 28px"><h1 style="margin:0 0 18px;font-size:22px;color:#0b2d59">${escapeHtml(heading)}</h1><div style="font-size:15px;line-height:1.8;color:#334155">${safeMessage}</div>${detailRows}<div style="margin-top:26px;padding:16px;border-radius:12px;background:#eff6ff;color:#1e3a8a;font-size:13px;line-height:1.7"><strong>Need assistance?</strong><br>Contact Navstar Digital Hub using the official contacts above. Never share your password, M-Pesa PIN or one-time verification code with anyone claiming to be support.</div><div style="margin-top:24px;color:#334155;font-size:14px;line-height:1.7">Warm regards,<br><strong style="color:#0b2d59">Navstar Digital Hub</strong><br>Student Finance &amp; Support Team<br><span style="color:#64748b;font-size:12px">HOME OF TECHNOCRATS</span></div></td></tr><tr><td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#64748b;font-size:11px;line-height:1.7">This is an automated message from Navstar Digital Hub.<br>HOME OF TECHNOCRATS · Learn • Create • Innovate • Empower</td></tr></table></td></tr></table></body></html>` };
}
export async function sendBrandedEmail(env, { email, subject, message, heading, preheader, details }) {
  if (!email || !env.RESEND_API_KEY || !env.MAIL_FROM) {
    console.error('Email not sent: recipient or Resend configuration is missing.');
    return { ok: false, reason: 'Email delivery is not configured.' };
  }
  const template = brandedEmail({ subject, message, heading, preheader, details });
  const response = await fetch(EMAIL_ENDPOINT, { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [email], subject: template.subject, text: template.text, html: template.html }) });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('Resend email delivery failed:', response.status, detail.slice(0, 500));
    return { ok: false, reason: 'Email provider rejected the message.' };
  }
  return { ok: true, provider: 'Resend' };
}
function normalizeKenyanMobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('254')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if (digits.startsWith('7') && digits.length === 9) return `254${digits}`;
  if (digits.startsWith('1') && digits.length === 9) return `254${digits}`;
  return digits;
}
function navstarSmsMessage(message) {
  const body = String(message || '').trim();
  if (!body) return NAVSTAR_SMS_INTRO;
  if (body.toLowerCase().startsWith(NAVSTAR_SMS_INTRO.toLowerCase())) return body;
  return `${NAVSTAR_SMS_INTRO}\n\n${body}\n\nNavstar Digital Hub: https://navstardigitalhub.co.ke`;
}
function classifySmsCategory(subjectOrMessage = '') {
  const value = String(subjectOrMessage).toLowerCase();
  if (/\b(otp|one[- ]time|passcode|reset code)\b|\b(verification|security|login|sign[- ]?in)\s+(code|pin)\b/.test(value)) return 'otp';
  if (/\b(admitted|successfully enrolled|enrolment approved|enrollment approved|application approved|admission offer)\b|\badmission.{0,30}(accepted|confirmed|successful|approved)\b/.test(value)) return 'admission';
  if (/\b(order|service request|service progress|ready for collection|delivery status|work is ready)\b/.test(value)) return 'service';
  if (/\b(payment|receipt|fee balance|transaction)\b/.test(value)) return 'payment';
  return 'general';
}

async function smsPermission(env, mobile, category) {
  const defaults = { dailyLimit: 40, recipientDailyLimit: 2 };
  if (!env.DB) return ['otp','admission'].includes(category) ? { allowed: true } : { allowed: false, reason: 'SMS controls are unavailable; non-priority SMS is paused.' };
  const row = await env.DB.prepare("SELECT value FROM system_state WHERE key='admin-configuration'").first().catch(() => null);
  let controls = {};
  try { controls = JSON.parse(row?.value || '{}')['sms-controls'] || {}; } catch { controls = {}; }
  const enabled = category === 'otp' ? controls.otpEnabled !== false
    : category === 'admission' ? controls.admissionEnabled !== false
    : category === 'service' ? controls.serviceProgressEnabled === true
    : category === 'payment' ? controls.paymentUpdatesEnabled === true
    : category === 'manual' ? controls.manualSmsEnabled === true
    : controls.generalUpdatesEnabled === true;
  if (!enabled) return { allowed: false, reason: 'This SMS category is disabled by the administrator.' };
  const dailyLimit = Math.max(1, Math.min(500, Number(controls.dailyLimit) || defaults.dailyLimit));
  const recipientLimit = Math.max(1, Math.min(10, Number(controls.recipientDailyLimit) || defaults.recipientDailyLimit));
  const usageDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS navstar_sms_daily_usage (
    usage_date TEXT NOT NULL, mobile TEXT NOT NULL, category TEXT NOT NULL, message_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (usage_date, mobile, category)
  )`).run();
  const totals = await env.DB.prepare('SELECT COALESCE(SUM(message_count),0) AS total FROM navstar_sms_daily_usage WHERE usage_date=?').bind(usageDate).first();
  const recipient = await env.DB.prepare('SELECT COALESCE(SUM(message_count),0) AS total FROM navstar_sms_daily_usage WHERE usage_date=? AND mobile=?').bind(usageDate,mobile).first();
  const priority = ['otp','admission'].includes(category);
  if (Number(totals?.total || 0) >= dailyLimit + (priority ? 10 : 0)) return { allowed: false, reason: 'The daily Navstar SMS budget has been reached. Use email or in-app notifications, or try again tomorrow.' };
  if (Number(recipient?.total || 0) >= recipientLimit + (category === 'otp' ? 2 : 0)) return { allowed: false, reason: 'The daily SMS limit for this phone number has been reached.' };
  return { allowed: true, usageDate };
}

export async function sendTextSms(env, phone, message, options = {}) {
  const mobile = normalizeKenyanMobile(phone);
  if (!/^254\d{9}$/.test(mobile)) throw new Error('TextSMS rejected notification: recipient must be a valid Kenyan mobile number.');
  const category = options.category || classifySmsCategory(message);
  const permission = await smsPermission(env, mobile, category);
  if (!permission.allowed) {
    console.info('Navstar SMS skipped by administrator policy:', category, permission.reason);
    return { provider: 'TextSMS', accepted: false, skipped: true, category, reason: permission.reason, mobile };
  }
  const response = await fetch(TEXTSMS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ apikey: env.TEXTSMS_API_KEY, partnerID: env.TEXTSMS_PARTNER_ID, mobile, message: navstarSmsMessage(message), shortcode: env.TEXTSMS_SENDER_ID || 'TextSMS' }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`TextSMS HTTP error ${response.status}.`);
  const result = payload?.responses?.[0];
  const code = Number(result?.['respose-code'] ?? result?.['response-code']);
  if (code !== 200) {
    const description = String(result?.['response-description'] || payload?.message || 'Unknown TextSMS response');
    throw new Error(`TextSMS delivery request failed (${Number.isFinite(code) ? code : 'no code'}): ${description}`);
  }
  if (permission.usageDate && env.DB) {
    await env.DB.prepare(`INSERT INTO navstar_sms_daily_usage(usage_date,mobile,category,message_count) VALUES(?,?,?,1)
      ON CONFLICT(usage_date,mobile,category) DO UPDATE SET message_count=message_count+1`).bind(permission.usageDate,mobile,category).run();
  }
  return { provider: 'TextSMS', accepted: true, messageId: result?.messageid ?? null, mobile, category, responseDescription: result?.['response-description'] || 'Success' };
}
export async function sendCustomerNotice(env, { email, phone, subject, message, details }) {
  const tasks = [];
  if (email) tasks.push(sendBrandedEmail(env, { email, subject, message, heading: subject, details }));
  if (phone && env.TEXTSMS_API_KEY && env.TEXTSMS_PARTNER_ID) tasks.push(sendTextSms(env, phone, message, { category: classifySmsCategory(subject + ' ' + message) }));
  else if (phone) console.error('TextSMS notification not sent: TEXTSMS_API_KEY or TEXTSMS_PARTNER_ID is not configured.');
  const results = await Promise.allSettled(tasks);
  for (const result of results) {
    if (result.status === 'rejected' || (result.status === 'fulfilled' && result.value?.ok === false)) {
      console.error('Customer notification delivery failure:', result.status === 'rejected' ? String(result.reason?.message || result.reason) : result.value?.reason);
    }
  }
  return results;
}
export function queueCustomerNotice(context, env, notice) {
  const task = sendCustomerNotice(env, notice).catch((error) => {
    console.error('Customer notification task failed:', String(error?.message || error));
  });
  if (typeof context?.waitUntil === 'function') context.waitUntil(task);
  else void task;
}
