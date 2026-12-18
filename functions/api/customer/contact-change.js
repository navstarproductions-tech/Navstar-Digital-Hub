import { getCustomerSession } from '../../_shared/customer-auth.js';
import { sha256 } from '../../_shared/auth.js';
import { sendBrandedEmail, sendTextSms } from '../../_shared/notifications.js';
import { error, isSameOrigin, json, readJson, safeString, normalizePhone } from '../../_shared/http.js';

async function ensureTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS customer_contact_change_otps (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
    contact_type TEXT NOT NULL CHECK(contact_type IN ('email','phone')),
    new_value TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE(customer_id,contact_type)
  )`).run();
}
export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Customer contact verification is not configured.', 503);
  const customer = await getCustomerSession(request, env);
  if (!customer) return error('Sign in to change your contact details.', 401);
  let body;
  try { body = await readJson(request, 2048); } catch { return error('Invalid verification request.'); }
  const type = safeString(body.type, 8);
  if (!['email','phone'].includes(type)) return error('Choose email or phone verification.');
  await ensureTable(env.DB);
  if (body.action === 'request') {
    const raw = safeString(body.value, 254);
    const value = type === 'email' ? raw.toLowerCase() : normalizePhone(raw);
    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return error('Enter a valid new email address.');
    if (type === 'phone' && !value) return error('Enter a valid Kenyan phone number.');
    if (type === 'email') {
      const used = await env.DB.prepare('SELECT id FROM customer_accounts WHERE email=? COLLATE NOCASE AND id<>?').bind(value, customer.id).first();
      if (used) return error('That email address is already linked to another Navstar account.', 409);
    }
    const otp = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare(`INSERT INTO customer_contact_change_otps (id,customer_id,contact_type,new_value,otp_hash,expires_at,attempts)
      VALUES (?,?,?,?,?,?,0)
      ON CONFLICT(customer_id,contact_type) DO UPDATE SET id=excluded.id,new_value=excluded.new_value,otp_hash=excluded.otp_hash,expires_at=excluded.expires_at,attempts=0,created_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
      .bind(crypto.randomUUID(), customer.id, type, value, await sha256(otp), expires).run();
    const delivery = type === 'email'
      ? await sendBrandedEmail(env, { email: value, subject: 'Verify your new Navstar email address', heading: 'Confirm your new email address', message: `Hello ${customer.fullName},\n\nYour Navstar email-change verification code is: ${otp}\n\nIt expires in 10 minutes. If you did not request this change, ignore this message.` })
      : await sendTextSms(env, value, `Your Navstar Digital Hub phone-change verification code is ${otp}. It expires in 10 minutes. Do not share this code.`, { category: 'otp' });
    if (!delivery?.ok && !delivery?.accepted) {
      await env.DB.prepare('DELETE FROM customer_contact_change_otps WHERE customer_id=? AND contact_type=?').bind(customer.id, type).run();
      return error('We could not deliver the verification code. Check your contact details or contact Navstar support.', 503);
    }
    return json({ message: `A verification code has been sent to your new ${type}. It expires in 10 minutes.` }, 202);
  }
  if (body.action === 'verify') {
    const code = safeString(body.code, 6);
    if (!/^\d{6}$/.test(code)) return error('Enter the six-digit verification code.');
    const pending = await env.DB.prepare('SELECT * FROM customer_contact_change_otps WHERE customer_id=? AND contact_type=?').bind(customer.id, type).first();
    if (!pending) return error('No pending contact change was found. Request a new code.', 404);
    if (new Date(pending.expires_at).getTime() <= Date.now()) {
      await env.DB.prepare('DELETE FROM customer_contact_change_otps WHERE customer_id=? AND contact_type=?').bind(customer.id, type).run();
      return error('The verification code has expired. Request a new one.', 410);
    }
    if (Number(pending.attempts) >= 5) {
      await env.DB.prepare('DELETE FROM customer_contact_change_otps WHERE customer_id=? AND contact_type=?').bind(customer.id, type).run();
      return error('Too many incorrect attempts. Request a new code.', 429);
    }
    if (await sha256(code) !== pending.otp_hash) {
      await env.DB.prepare('UPDATE customer_contact_change_otps SET attempts=attempts+1 WHERE customer_id=? AND contact_type=?').bind(customer.id, type).run();
      return error('That verification code is incorrect.');
    }
    if (type === 'email') {
      const used = await env.DB.prepare('SELECT id FROM customer_accounts WHERE email=? COLLATE NOCASE AND id<>?').bind(pending.new_value, customer.id).first();
      if (used) return error('That email address is now in use. Request a code for another address.', 409);
      await env.DB.batch([
        env.DB.prepare("UPDATE service_requests SET email=? WHERE lower(email)=lower(?)").bind(pending.new_value, customer.email),
        env.DB.prepare("UPDATE customer_accounts SET email=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(pending.new_value, customer.id)
      ]);
    } else {
      await env.DB.prepare("UPDATE customer_accounts SET phone=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(pending.new_value, customer.id).run();
    }
    await env.DB.prepare('DELETE FROM customer_contact_change_otps WHERE customer_id=? AND contact_type=?').bind(customer.id, type).run();
    return json({ message: `Your ${type} address has been changed successfully after verification.` });
  }
  return error('Unsupported contact verification action.');
}
