import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { settlePayment } from '../../../lib/access';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Payment | Instrict Quizmate', robots: { index: false, follow: false } };

// Where Paystack sends the student back. The payment is checked with Paystack here, so access does not wait for the webhook.
export default async function Done({ searchParams }) {
  // The student may come back from Paystack without a live session (Clerk can drop it on the way back). The payment
  // is confirmed with Paystack and credited only to the account that started it, so no sign-in is needed to settle it.
  const { userId } = await auth();
  const sp = await searchParams;
  const reference = String(sp?.reference || sp?.trxref || '').slice(0, 80);

  let state = 'unknown';
  if (reference) {
    state = (await settlePayment(reference)).state;
  }

  const view = {
    success: ['Payment received', 'Your access is active. Thank you.'],
    pending: ['Still confirming', 'Your payment is not confirmed yet. Wait a minute and refresh this page. If money left your account, access is added as soon as Paystack confirms it.'],
    failed: ['Payment did not go through', 'You were not charged. You can try again.'],
    mismatch: ['We could not confirm this payment', 'Please message us with your payment reference and we will sort it out.'],
    unknown: ['We could not find that payment', 'If you paid, message us with your payment reference and we will sort it out.'],
  }[state] || ['Payment', ''];

  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <h1>{view[0]}</h1>
      <p className="muted">{view[1]}</p>
      {reference && <p className="muted small">Reference: {reference}</p>}
      <div className="row">
        {!userId ? (
          <Link href="/sign-in?redirect_url=/dashboard" className="btn">{state === 'success' ? 'Sign in to continue' : 'Sign in'}</Link>
        ) : state === 'success' ? (
          <>
            <Link href="/study" className="btn">Go to Study</Link>
            <Link href="/practice" className="btn ghost">Practice</Link>
          </>
        ) : (
          <>
            {state === 'pending' && <Link href={`/pay/done?reference=${encodeURIComponent(reference)}`} className="btn">Check again</Link>}
            <Link href="/pay" className="btn ghost">See plans</Link>
          </>
        )}
      </div>
    </div>
  );
}