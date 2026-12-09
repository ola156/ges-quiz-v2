import { NextResponse } from 'next/server';
import { randomBytes, randomUUID } from 'crypto';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../../../lib/supabase';
import { sameOrigin } from '../../../../lib/guard';
import { getMember } from '../../../../lib/member';
import { getSettings, plansFor } from '../../../../lib/access';
import { initialize, paystackReady } from '../../../../lib/paystack';
import { limited } from '../../../../lib/ratelimit';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Creates a payment and returns the Paystack page to send the student to.
export async function POST(req) {
  const { userId } = await auth();
  if (!userId) return bad('Please sign in again.', 401);
  if (!sameOrigin(req)) return bad('Request refused.', 403);
  if (!paystackReady()) return bad('Payments are not set up yet. Please try again soon.', 503);
  if (limited(`pay:${userId}`, 8, 10 * 60 * 1000)) return bad('Too many attempts. Wait a few minutes and try again.', 429);
  let b;
  try { b = await req.json(); } catch { return bad('Bad request'); }

  // Never keep more than a handful of unfinished payments per student, so the table cannot be filled with junk.
  const since = new Date(Date.now() - 3600000).toISOString();
  const { count: open } = await db().from('payments').select('id', { count: 'exact', head: true }).eq('clerk_id', userId).eq('status', 'pending').gt('created_at', since);
  if ((open || 0) >= 10) return bad('Too many unfinished payments. Wait an hour and try again.', 429);

  const member = await getMember(userId);
  if (!member || member.role === 'tutor') return bad('Only students can subscribe.', 403);
  if (!member.email) return bad('Your account has no email. Sign out and sign in again.');

  const settings = await getSettings();
  const plan = plansFor(settings, member.track).find((p) => p.id === b.planId);
  if (!plan) return bad('That plan is not available.', 404);

  const reference = `iq_${Date.now().toString(36)}_${randomBytes(5).toString('hex')}`;
  const snapshot = { id: plan.id, name: plan.name, price: plan.price, days: plan.days || 0, until: plan.until || null };
  const { error } = await db().from('payments').insert({ id: randomUUID(), clerk_id: userId, reference, amount: plan.price, plan: snapshot });
  if (error) return bad('Could not start the payment. Try again.', 500);

  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const { ok, json } = await initialize({
    email: member.email, naira: plan.price, reference, callback: `${origin}/pay/done`, metadata: { clerk_id: userId, plan: plan.id },
  });
  const url = json?.data?.authorization_url;
  if (!ok || !url) {
    const why = typeof json?.message === 'string' ? json.message.slice(0, 160) : '';
    console.error('Paystack initialize failed:', JSON.stringify(json || {}).slice(0, 400));
    await db().from('payments').update({ status: 'failed' }).eq('reference', reference).eq('status', 'pending');
    return bad(`Paystack could not start the payment${why ? `: ${why}` : ''}. Try again.`, 502);
  }
  return NextResponse.json({ url });
}