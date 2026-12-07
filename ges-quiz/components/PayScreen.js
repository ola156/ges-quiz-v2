import { getAccess, plansFor } from '../lib/access';
import PayPlans from './PayPlans';

const when = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });

// The plans and what the student has right now. Used by the Plans page and by the lock screen.
export default async function PayScreen({ userId, track, locked }) {
  const a = await getAccess(userId);
  const plans = plansFor(a.settings, track);
  const trialDays = a.settings.paywall.trial_days;
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <div className="stack tight">
        <h1>{locked ? 'Your free trial has ended' : 'Plans'}</h1>
        {locked && <p className="muted">Pick a plan to keep using Study, Practice and the Question bank. Your History and Leaderboard stay open.</p>}
        {!locked && a.status === 'trial' && <p className="muted">You are on the free trial. It ends on {when(a.until)}, {a.daysLeft} day{a.daysLeft === 1 ? '' : 's'} from now.</p>}
        {!locked && a.status === 'paid' && <p className="muted">Your access runs until {when(a.until)}. Paying again adds time on top.</p>}
        {!locked && a.status === 'free' && <p className="muted">Everything is open right now. Plans start when the free period ends.</p>}
        {!locked && a.status === 'expired' && <p className="muted">Your {trialDays}-day free trial has ended.</p>}
      </div>
      {plans.length ? <PayPlans plans={plans} /> : <p className="muted">No plans are open for your exam right now. Check back soon.</p>}
      <p className="muted small">Payments are handled by Paystack. You can pay with a card, bank transfer or USSD. Access starts as soon as the payment is confirmed.</p>
    </div>
  );
}