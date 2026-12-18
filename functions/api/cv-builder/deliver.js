import { error, isSameOrigin, json } from '../../_shared/http.js';

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB || !env.RESEND_API_KEY || !env.MAIL_FROM) return error('CV email delivery is not configured.', 503);
  let body;
  try { body = await request.json(); } catch { return error('Invalid delivery request.'); }
  const paymentId = String(body.paymentId || '').trim().slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
  const files = Array.isArray(body.files) ? body.files : [];
  if (!paymentId || !/^\\S+@\\S+\\.\\S+$/.test(email) || !files.length || files.length > 2) return error('Payment, email and CV file details are required.');
  const payment = await env.DB.prepare(`SELECT p.id,p.status,p.purpose,s.email,s.customer_name,s.display_ref,s.notes
    FROM payments p JOIN service_requests s ON s.id=p.reference_id
    WHERE p.id=? AND p.purpose='service'`).bind(paymentId).first();
  if (!payment || payment.status !== 'paid') return error('The CV payment has not been confirmed.', 402);\n  let orderNotes = {}; try { orderNotes = JSON.parse(payment.notes || '{}'); } catch {}\n  if (!String(orderNotes.manualDescription || '').startsWith('Professional CV Builder -')) return error('This payment is not a Navstar CV Builder order.', 403);
  if (String(payment.email || '').toLowerCase() !== email) return error('Use the same email address entered at CV checkout.', 403);
  const attachments = [];
  let totalBytes = 0;
  for (const file of files) {
    const filename = String(file?.filename || '').replace(/[^a-zA-Z0-9._ -]/g, '').slice(0, 100);
    const content = String(file?.content || '');
    if (!filename || !/\\.docx$/i.test(filename) || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) return error('Only a valid Microsoft Word CV attachment is accepted.');
    const bytes = Math.floor(content.length * 3 / 4);
    totalBytes += bytes;
    if (bytes > 4 * 1024 * 1024 || totalBytes > 5 * 1024 * 1024) return error('The CV attachment exceeds the email size limit.', 413);
    attachments.push({ filename, content, content_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  const safeName = String(payment.customer_name || 'Customer').replace(/[<>]/g, '');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [email],
      subject: 'Your completed Navstar CV — ' + (payment.display_ref || payment.id),
      text: 'Hello ' + safeName + ',\\n\\nYour M-Pesa payment has been confirmed. Your completed Microsoft Word CV is attached. You can also download or print your selected PDF from the CV Builder.\\n\\nThank you for using Navstar Digital Hub.\\nHome of Technocrats.',
      html: '<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#183153"><div style="padding:24px;background:#0b2d59;color:white"><h2 style="margin:0">NAVSTAR DIGITAL HUB</h2><p style="margin:6px 0 0;color:#f5ce72">HOME OF TECHNOCRATS</p></div><div style="padding:26px"><h2>Your CV is ready</h2><p>Hello ' + safeName + ',</p><p>Your M-Pesa payment has been confirmed. Your completed Microsoft Word CV is attached to this email.</p><p>You can also download or print your selected PDF from the CV Builder.</p><p>Thank you for choosing Navstar Digital Hub.</p></div></div>',
      attachments
    })
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('[cv-builder] email delivery failed', response.status, detail.slice(0, 300));
    return error('Payment is confirmed, but the CV email could not be sent. Please download your Word file here and contact Navstar if needed.', 502);
  }
  return json({ sent: true, email });
}
