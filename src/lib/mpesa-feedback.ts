export function mpesaFeedback(value: unknown): string {
  const raw = String(value ?? '').replace(/[\\r\\n]+/g, ' ').trim();
  if (!raw) return 'Safaricom has not returned a final response yet. Keep the payment reference and check again shortly.';
  const message = raw.toLowerCase();

  if (/insufficient|not enough funds|low balance|balance is too low/.test(message)) {
    return 'Insufficient M-Pesa balance. Top up your M-Pesa account and try again. Safaricom response: ' + raw;
  }
  if (/cancelled by user|canceled by user|request cancelled|request canceled|user cancelled|user canceled/.test(message)) {
    return 'The M-Pesa request was cancelled on the phone. Start a new request if you still want to pay. Safaricom response: ' + raw;
  }
  if (/1032/.test(message)) {
    return 'You cancelled the M-Pesa request on your phone. You can try again whenever you are ready. Safaricom response: ' + raw;
  }
  if (/1037|timeout|timed out|no response|request expired/.test(message)) {
    return 'The M-Pesa request timed out or your phone did not respond. Check your messages and M-Pesa balance before retrying to avoid paying twice. Safaricom response: ' + raw;
  }
  if (/limit exceeded|transaction limit|daily limit|maximum.*amount/.test(message)) {
    return 'The transaction has exceeded an M-Pesa limit. Try a smaller amount or contact Safaricom. Safaricom response: ' + raw;
  }
  if (/not registered|unregistered|invalid phone|invalid msisdn/.test(message)) {
    return 'This phone number may not be registered for M-Pesa. Check the number and try again. Safaricom response: ' + raw;
  }
  if (/wrong pin|invalid pin|pin error/.test(message)) {
    return 'The PIN was not accepted. Check your M-Pesa PIN and retry using the official prompt on your phone. Safaricom response: ' + raw;
  }
  if (/system error|temporarily unavailable|service unavailable|internal error/.test(message)) {
    return 'Safaricom is temporarily unable to process this request. Wait a moment and try again. Safaricom response: ' + raw;
  }
  return 'Payment was not completed. ' + raw;
}
