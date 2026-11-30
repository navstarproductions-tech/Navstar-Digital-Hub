import { error, isSameOrigin, json, readJson, safeString, uuid, normalizePhone } from '../../../_shared/http.js';
import { sendCustomerNotice } from '../../../_shared/notifications.js';

const digest = async value => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
};
const makeCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const makeToken = () => { const bytes = crypto.getRandomValues(new Uint8Array(32)); return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
const maskEmail = value => {
  const [name, domain] = String(value || '').split('@');
  return name && domain ? name.slice(0,1) + '***@' + domain : '';
};
const maskPhone = value => {
  const digits = normalizePhone(value);
  return digits.length >= 10 ? '+' + digits.slice(0,3) + '******' + digits.slice(-2) : '';
};

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Account recovery is not configured.', 503);
  let body;
  try { body = await readJson(request, 2048); } catch { return error('Enter your registered student email address.'); }

  const email = safeString(body.email ?? body.identifier ?? '', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid registered student email address.');
  const account = await env.DB.prepare(`
    SELECT u.id,u.name,u.email,
      COALESCE(NULLIF(trim(p.phone),''),(SELECT e.phone FROM enrollments e WHERE lower(e.email)=lower(u.email) AND e.phone IS NOT NULL AND trim(e.phone)<>'' ORDER BY e.created_at DESC LIMIT 1)) AS phone
    FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id
    WHERE lower(trim(u.email))=? AND u.role='student' AND u.status='active' LIMIT 1
  `).bind(email).first();

  if (body.action === 'validate') {
    if (!account) return error('No active student account was found with that email address. Check the email or contact Navstar support.', 404);
    return json({
      valid: true,
      email: maskEmail(account.email),
      phone: maskPhone(account.phone),
      available: { email: Boolean(account.email), sms: Boolean(maskPhone(account.phone)) },
      message: 'Student account validated. Choose where to receive your verification code.'
    });
  }

  if (body.action === 'send_link') {
    if (!account) return error('The student account could not be validated. Start again with your registered email address.', 404);
    if (!env.RESEND_API_KEY || !env.MAIL_FROM) return error('Email password-reset links are temporarily unavailable. Contact Navstar support.', 503);
    const recentLinks = await env.DB.prepare("SELECT COUNT(*) AS count FROM student_recovery_codes WHERE email=? AND delivery_channel='email' AND otp_hash=reset_token_hash AND julianday(created_at)>julianday('now','-1 hour')").bind(email).first();
    if (Number(recentLinks?.count || 0) >= 3) return error('Too many password-reset link requests. Please wait before requesting another link.', 429);
    const resetToken = makeToken();
    const tokenHash = await digest(resetToken);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const verifiedAt = new Date().toISOString();
    await env.DB.prepare("UPDATE student_recovery_codes SET used_at=datetime('now'),reset_token_hash=NULL WHERE user_id=? AND used_at IS NULL").bind(account.id).run();
    await env.DB.prepare("INSERT INTO student_recovery_codes (id,user_id,email,otp_hash,expires_at,recovery_identifier,delivery_channel,verified_at,reset_token_hash) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(uuid(),account.id,email,tokenHash,expiresAt,email,'email',verifiedAt,tokenHash).run();
    const resetUrl = new URL('/student-recovery?token=' + encodeURIComponent(resetToken), request.url).toString();
    const delivery = await sendCustomerNotice(env, {
      email: account.email,
      subject: 'Reset your Navstar student account password',
      message: 'A password reset was requested for your Navstar Digital Hub student account. Open the secure link below to choose a new password. No OTP is required. This link expires in exactly 10 minutes and can only be used once.' + String.fromCharCode(10,10) + resetUrl + String.fromCharCode(10,10) + 'If you did not request this change, ignore this email.'
    });
    if (!delivery.some(result => result.status === 'fulfilled' && result.value?.ok !== false)) {
      await env.DB.prepare("UPDATE student_recovery_codes SET used_at=datetime('now'),reset_token_hash=NULL WHERE user_id=? AND recovery_identifier=? AND delivery_channel='email' AND otp_hash=reset_token_hash AND used_at IS NULL").bind(account.id,email).run();
      return error('The password-reset email could not be delivered. Please try again later.', 502);
    }
    return json({ sent:true, channel:'email_link', destination:maskEmail(account.email), expiresInSeconds:600, message:'A secure password-reset link has been sent to your registered email address. It expires in 10 minutes.' });
  }

  const channel = body.channel === 'sms' ? 'sms' : body.channel === 'email' ? 'email' : '';
  if (!channel) return error('Choose email or SMS to receive your verification code.');
  if (!account) return error('The student account could not be validated. Start again with your registered email address.', 404);
  if (channel === 'sms' && !maskPhone(account.phone)) return error('There is no registered mobile number on this student account. Choose email instead.');
  if (channel === 'email' && (!env.RESEND_API_KEY || !env.MAIL_FROM)) return error('Email recovery is temporarily unavailable. Contact Navstar support.', 503);
  if (channel === 'sms' && (!env.TEXTSMS_API_KEY || !env.TEXTSMS_PARTNER_ID)) return error('SMS recovery is temporarily unavailable. Contact Navstar support.', 503);

  const activeCode = await env.DB.prepare(`
    SELECT id,delivery_channel,expires_at
    FROM student_recovery_codes
    WHERE user_id=? AND used_at IS NULL AND verified_at IS NULL
      AND reset_token_hash IS NULL AND julianday(expires_at)>julianday('now')
    ORDER BY created_at DESC LIMIT 1
  `).bind(account.id).first();
  if (activeCode) {
    const activeChannel = activeCode.delivery_channel === 'sms' ? 'sms' : 'email';
    const remainingSeconds = Math.max(1,Math.ceil((new Date(activeCode.expires_at).getTime()-Date.now())/1000));
    return json({
      sent:true, reused:true, channel:activeChannel,
      destination:activeChannel === 'sms' ? maskPhone(account.phone) : maskEmail(account.email),
      expiresInSeconds:remainingSeconds,
      message:`A verification code has already been sent to your registered ${activeChannel === 'sms' ? 'phone number' : 'email address'}. Use that same code. You can request another only after this code expires.`
    });
  }

  const recent = await env.DB.prepare("SELECT COUNT(*) AS count FROM student_recovery_codes WHERE email=? AND delivery_channel=? AND julianday(created_at)>julianday('now','-1 hour')").bind(email,channel).first();
  if (Number(recent?.count || 0) >= 3) return error('Too many recovery requests. Please wait before requesting another code.', 429);

  const otp = makeCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE student_recovery_codes SET used_at=datetime('now'),reset_token_hash=NULL WHERE user_id=? AND used_at IS NULL").bind(account.id).run();
  await env.DB.prepare('INSERT INTO student_recovery_codes (id,user_id,email,otp_hash,expires_at,recovery_identifier,delivery_channel) VALUES (?,?,?,?,?,?,?)')
    .bind(uuid(),account.id,email,await digest(otp),expiresAt,email,channel).run();

  const message = `Your Navstar Digital Hub student password reset code is ${otp}. It expires in 10 minutes, allows five attempts and can be used once. If you did not request this reset, ignore this message. HOME OF TECHNOCRATS.`;
  const results = await sendCustomerNotice(env, {
    email: channel === 'email' ? account.email : '',
    phone: channel === 'sms' ? account.phone : '',
    subject: 'Your Navstar student password reset code',
    message,
  });
  if (!results.some(result => result.status === 'fulfilled')) {
    await env.DB.prepare("UPDATE student_recovery_codes SET used_at=datetime('now') WHERE user_id=? AND recovery_identifier=? AND used_at IS NULL").bind(account.id,email).run();
    return error('The verification code could not be delivered. Please try the other contact method.', 502);
  }
  return json({
    sent: true, channel,
    destination: channel === 'sms' ? maskPhone(account.phone) : maskEmail(account.email),
    expiresInSeconds: 600,
    message: `A six-digit verification code was sent to your registered ${channel === 'sms' ? 'phone number' : 'email address'}.`
  });
}
