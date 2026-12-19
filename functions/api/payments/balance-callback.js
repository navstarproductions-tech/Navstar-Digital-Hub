import { error, json, safeString } from '../../_shared/http.js';

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.DARAJA_CALLBACK_TOKEN) return error('Callback is not configured.', 503);
  const url = new URL(request.url);
  if (!safeEqual(url.searchParams.get('token') || '', env.DARAJA_CALLBACK_TOKEN)) return error('Not found.', 404);

  let body;
  try { body = await request.json(); } catch { return error('Invalid callback body.'); }
  const result = body?.Result;
  if (!result) return error('Invalid balance callback.');
  const rawParams = result.ResultParameters?.ResultParameter;
  const params = Array.isArray(rawParams) ? rawParams : rawParams && typeof rawParams === 'object' ? Object.entries(rawParams).map(([Key, Value]) => ({ Key, Value })) : [];
  const unwrap = value => {
    if (value && typeof value === 'object') return value.Value ?? value.value ?? value.Amount ?? value.amount ?? JSON.stringify(value);
    return value;
  };
  const parsed = Object.fromEntries(params.map(item => [String(item.Key || item.Name || '').trim().toLowerCase().replace(/[^a-z]/g, ''), unwrap(item.Value ?? item.value)]));
  const balanceText = safeString(parsed.accountbalance ?? parsed.accountbalances ?? result.AccountBalance ?? result.accountBalance, 4000);
  const requestId = safeString(result.OriginatorConversationID || result.ConversationID, 120);
  const resultCode = Number(result.ResultCode);
  // Daraja returns a pipe-delimited account string, usually with Working Account first.
  // Read that account explicitly; fall back to the first KES amount for variant responses.
  const parts = balanceText.split('|').map(part => part.trim());
  const workingIndex = parts.findIndex(part => /working account/i.test(part));
  let amountText = '';
  if (workingIndex >= 0) {
    const accountEnd = parts.findIndex((part, index) => index > workingIndex && /^(utility account|organisation account|organization account|merchant account|charges paid account|charge paid account)$/i.test(part));
    const kesIndex = parts.findIndex((part, index) => index > workingIndex && (accountEnd < 0 || index < accountEnd) && /^(KES|KSH)$/i.test(part));
    if (kesIndex >= 0) amountText = parts[kesIndex + 1] || '';
  }
  if (!amountText) {
    const kesIndex = parts.findIndex(part => /^(KES|KSH)$/i.test(part));
    if (kesIndex >= 0) amountText = parts[kesIndex + 1] || '';
  }
  if (!amountText) {
    const match = balanceText.match(/(?:KES|KSH)\s*\|?\s*([0-9,]+(?:\.[0-9]+)?)/i);
    amountText = match?.[1] || '';
  }
  const amount = amountText && /^[0-9,]+(?:\.[0-9]+)?$/.test(amountText) ? Number(amountText.replace(/,/g, '')) : null;
  if (!requestId) return json({ ResultCode: 0, ResultDesc: 'Accepted.' });

  let row = await env.DB.prepare('SELECT id FROM mpesa_balance_snapshots WHERE request_id = ? ORDER BY created_at DESC LIMIT 1').bind(requestId).first();
  // Daraja callback variants sometimes return the conversation ID that differs from
  // the identifier in the synchronous acknowledgement. Only use a fallback when
  // exactly one balance enquiry is still awaiting a callback, avoiding wrong matches.
  if (!row) {
    const pending = await env.DB.prepare(`SELECT id FROM mpesa_balance_snapshots
      WHERE result_code IS NULL AND received_at IS NULL
        AND created_at >= datetime('now', '-15 minutes')
      ORDER BY created_at DESC LIMIT 2`).all();
    if ((pending.results || []).length === 1) row = pending.results[0];
  }
  if (row) {
    await env.DB.prepare('UPDATE mpesa_balance_snapshots SET request_id = ?, result_code = ?, result_description = ?, balance_text = ?, balance_amount = ?, raw_result = ?, received_at = ? WHERE id = ?')
      .bind(requestId, Number.isFinite(resultCode) ? resultCode : -1, safeString(result.ResultDesc, 500), resultCode === 0 ? (balanceText || null) : null,
        resultCode === 0 && Number.isFinite(amount) ? amount : null, JSON.stringify(body).slice(0, 12000), new Date().toISOString(), row.id).run();
  } else {
    console.error('Unmatched Safaricom balance callback; no unique pending enquiry:', requestId, resultCode, safeString(result.ResultDesc, 300));
  }
  return json({ ResultCode: 0, ResultDesc: 'Accepted.' });
}
