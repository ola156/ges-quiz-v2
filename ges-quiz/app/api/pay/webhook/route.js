import { NextResponse } from 'next/server';
import { validSignature } from '../../../../lib/paystack';
import { settlePayment } from '../../../../lib/access';

// Paystack calls this when a payment goes through. The signature proves it came from Paystack, and the payment
// is checked with Paystack again before any access is given.
export async function POST(req) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get('x-paystack-signature'))) return NextResponse.json({ error: 'Bad signature' }, { status: 401 });
  let evt;
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }
  if (evt?.event === 'charge.success' && typeof evt.data?.reference === 'string') {
    await settlePayment(evt.data.reference);
  }
  return NextResponse.json({ ok: true });
}