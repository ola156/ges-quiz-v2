import { createHmac, timingSafeEqual } from 'crypto';

const API = 'https://api.paystack.co';
export const paystackReady = () => Boolean(process.env.PAYSTACK_SECRET_KEY);

async function call(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok && json.status !== false, json };
}

// Starts a payment. Amount is in naira here and sent to Paystack in kobo.
export async function initialize({ email, naira, reference, callback, metadata }) {
  return call('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({ email, amount: Math.round(naira * 100), currency: 'NGN', reference, callback_url: callback, metadata }),
  });
}

// Asks Paystack what really happened. Nothing is trusted from the browser or the webhook body.
export async function verify(reference) {
  return call(`/transaction/verify/${encodeURIComponent(reference)}`);
}

// Paystack signs every webhook with the secret key (HMAC SHA512 of the raw body).
export function validSignature(raw, signature) {
  if (!paystackReady() || !signature) return false;
  const want = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex');
  const a = Buffer.from(want);
  const b = Buffer.from(String(signature));
  return a.length === b.length && timingSafeEqual(a, b);
}