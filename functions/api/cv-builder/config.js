const DEFAULT_PRICE = 50;
export async function onRequestGet({ env }) {
  if (!env.DB) return Response.json({ price: DEFAULT_PRICE, currency: 'KES' }, { headers: { 'Cache-Control': 'no-store' } });
  const row = await env.DB.prepare("SELECT value FROM system_state WHERE key='cv-builder-price-kes'").first();
  const amount = Number(row?.value);
  const price = Number.isSafeInteger(amount) && amount >= 1 && amount <= 150000 ? amount : DEFAULT_PRICE;
  return Response.json({ price, currency: 'KES' }, { headers: { 'Cache-Control': 'no-store' } });
}
