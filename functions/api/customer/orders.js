import { getCustomerSession } from '../../_shared/customer-auth.js';
import { error, json } from '../../_shared/http.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('Customer orders are not configured.', 503);
  const customer = await getCustomerSession(request, env);
  if (!customer) return error('Sign in to view your orders.', 401);
  const result = await env.DB.prepare(`
    SELECT id, display_ref AS reference, amount, status, notes, created_at AS createdAt
    FROM service_requests
    WHERE lower(email) = lower(?)
    ORDER BY created_at DESC
    LIMIT 50
  `).bind(customer.email).all();
  const orders = [];
  for (const row of result.results || []) {
    let items = [];
    try {
      const details = JSON.parse(row.notes || '{}');
      items = Array.isArray(details.items) ? details.items : [];
    } catch { items = []; }
    const payment = await env.DB.prepare(`
      SELECT status, receipt_number AS receiptNumber, transaction_date AS transactionDate,
             amount AS paidAmount, updated_at AS updatedAt
      FROM payments
      WHERE purpose = 'service' AND reference_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `).bind(row.id).first();
    orders.push({
      id: row.id,
      reference: row.reference,
      amount: Number(row.amount || 0),
      status: row.status || 'pending',
      paymentStatus: payment?.status || 'unpaid',
      receiptNumber: payment?.receiptNumber || null,
      paymentDate: payment?.transactionDate || null,
      createdAt: row.createdAt,
      items
    });
  }
  return json({ orders });
}
