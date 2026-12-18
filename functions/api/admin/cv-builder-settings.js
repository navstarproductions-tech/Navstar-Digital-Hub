import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, uuid } from '../../_shared/http.js';

const DEFAULT_PRICE = 50;
async function currentPrice(db) {
  const row = await db.prepare("SELECT value FROM system_state WHERE key='cv-builder-price-kes'").first();
  const amount = Number(row?.value);
  return Number.isSafeInteger(amount) && amount >= 1 && amount <= 150000 ? amount : DEFAULT_PRICE;
}
export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('CV pricing is not configured.', 503);
  const access = await requireRole(request, env, ['admin','principal','finance']);
  if (access.response) return access.response;
  return json({ price: await currentPrice(env.DB), currency: 'KES' });
}
export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('CV pricing is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  let body;
  try { body = await readJson(request, 2048); } catch { return error('Invalid pricing request.'); }
  const price = Number(body.price);
  if (!Number.isSafeInteger(price) || price < 1 || price > 150000) return error('Set a whole-shilling price between KSh 1 and KSh 150,000.');
  await env.DB.prepare("INSERT INTO system_state (key,value) VALUES ('cv-builder-price-kes',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(price)).run();
  await env.DB.prepare('INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id) VALUES (?,?,?,?,?)').bind(uuid(),access.user.id,'cv_builder_price_updated','service','cv-builder').run();
  return json({ price, currency: 'KES', updated: true });
}
