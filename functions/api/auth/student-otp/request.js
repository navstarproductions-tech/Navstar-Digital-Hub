import { createSession, sha256 } from '../../../_shared/auth.js';
import { error, isSameOrigin, json, normalizePhone, readJson, safeString, uuid } from '../../../_shared/http.js';
import { rateLimited } from '../../../_shared/rate-limit.js';
import { sendBrandedEmail, sendTextSms } from '../../../_shared/notifications.js';

const makeCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const maskEmail = value => { const [name, domain] = String(value || '').split('@'); return name && domain ? name.slice(0,1) + '***@' + domain : ''; };
const maskPhone = value => { const digits = String(value || '').replace(/\D/g, ''); return digits.length >= 9 ? '+' + digits.slice(0,3) + '******' + digits.slice(-2) : '******'; };

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Student verification is not configured.', 503);
  let body;
  try { body = await readJson(request, 2048); } catch { return error('Enter your registered student email or phone number.'); }
  const identifier = safeString(body.identifier, 254).toLowerCase();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const phone = isEmail ? '' : normalizePhone(identifier);
  if (!isEmail && !phone) return error('Enter a valid registered email address or Kenyan mobile number.');
  const lookupKey = isEmail ? identifier : phone;
  if (await rateLimited(env.DB, request, 'student-login-otp', { maximum: 4, minutes: 15 }, lookupKey)) return error('Too many OTP requests. Wait 15 minutes before trying again.', 429);

  let user = null;
  if (isEmail) {
    user = await env.DB.prepare(`SELECT u.id,u.name,u.email,u.must_change_password,p.phone
      FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id
      WHERE lower(trim(u.email))=? AND u.role='student' AND u.status='active' LIMIT 1`).bind(identifier).first();
  } else {
    const variants = [phone, '0' + phone.slice(3), phone.slice(3), '00' + phone];
    user = await env.DB.prepare(`SELECT u.id,u.name,u.email,u.must_change_password,p.phone
      FROM users u JOIN user_profiles p ON p.user_id=u.id
      WHERE u.role='student' AND u.status='active'
      AND replace(replace(replace(replace(replace(trim(p.phone),'+',''),' ',''),'-',''),'(',''),')','') IN (?,?,?,?)
      LIMIT 1`).bind(...variants).first();
  }
  if (!user) return error('No active student account matched those details. Check the registered email or phone, or contact Navstar.', 404);

  const channel = isEmail ? 'email' : 'sms';
  if (channel === 'email' && (!user.email || !env.RESEND_API_KEY || !env.MAIL_FROM)) return error('Email OTP delivery is not configured for this account. Contact Navstar support.', 503);
  if (channel === 'sms' && (!user.phone || !env.TEXTSMS_API_KEY || !env.TEXTSMS_PARTNER_ID)) return error('SMS OTP delivery is not configured for this account. Contact Navstar support.', 503);
  const recent = await env.DB.prepare("SELECT COUNT(*) AS total FROM student_login_otps WHERE user_id=? AND created_at > datetime('now','-1 hour')").bind(user.id).first();
  if (Number(recent?.total || 0) >= 6) return error('This account has reached its hourly OTP limit. Please try later.', 429);

  const code = makeCode();
  const id = uuid();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE student_login_otps SET consumed_at=datetime('now') WHERE user_id=? AND consumed_at IS NULL").bind(user.id).run();
  await env.DB.prepare('INSERT INTO student_login_otps (id,user_id,channel,otp_hash,expires_at) VALUES (?,?,?,?,?)').bind(id,user.id,channel,await sha256(code),expiresAt).run();

  try {
    if (channel === 'email') {
      const sent = await sendBrandedEmail(env, { email: user.email, subject: 'Your Navstar student sign-in code', heading: 'Student portal sign-in', message: `Your one-time sign-in code is ${code}. It expires in 10 minutes and can only be used once. If you did not request it, ignore this message.` });
      if (!sent.ok) throw new Error(sent.reason || 'Email delivery failed.');
    } else {
      await sendTextSms(env, user.phone, `Your Navstar Student Portal sign-in code is ${code}. It expires in 10 minutes. Do not share this code with anyone.`);
    }
  } catch (cause) {
    await env.DB.prepare("UPDATE student_login_otps SET consumed_at=datetime('now') WHERE id=?").bind(id).run();
    console.error('Student login OTP delivery failed:', String(cause?.message || cause));
    return error('We could not deliver your verification code. Check your registered contact details or contact Navstar.', 502);
  }
  return json({ sent: true, channel, destination: channel === 'sms' ? maskPhone(user.phone) : maskEmail(user.email), expiresInSeconds: 600, message: channel === 'sms' ? 'A one-time code was sent to your registered phone number.' : 'A one-time code was sent to your registered email address.' });
}
