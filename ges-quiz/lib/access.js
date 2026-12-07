import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { db } from './supabase';
import { normTrack } from './member';
import { verify } from './paystack';

const DAY = 86400000;

export const DEFAULT_SETTINGS = {
  paywall: { on: false, trial_days: 14, started_at: null },
  plans: [
    { id: 'monthly', name: '1 month', price: 500, days: 30, until: null, tracks: [], active: true },
    { id: 'quarter', name: '3 months', price: 1200, days: 90, until: null, tracks: [], active: true },
    { id: 'jamb-day', name: 'Until JAMB day', price: 1800, days: 0, until: '2027-05-31', tracks: ['jamb'], active: true },
    { id: 'semester', name: 'One semester', price: 1500, days: 120, until: null, tracks: ['university'], active: true },
  ],
};

async function readSettings() {
  const { data } = await db().from('app_settings').select('key, value').in('key', ['paywall', 'plans']);
  const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  return {
    paywall: { ...DEFAULT_SETTINGS.paywall, ...(m.paywall || {}) },
    plans: Array.isArray(m.plans) && m.plans.length ? m.plans : DEFAULT_SETTINGS.plans,
  };
}
// Settings change rarely, so they are kept for a minute. Admin saves clear this at once (tag: settings).
export const getSettings = unstable_cache(readSettings, ['app-settings'], { tags: ['settings'], revalidate: 60 });

const endOfDay = (ymd) => Date.parse(`${ymd}T23:59:59+01:00`); // Nigerian time

// Plans a student can buy now: switched on, for their exam, and not already past their end date.
export function plansFor(settings, track, now = Date.now()) {
  const t = normTrack(track);
  return settings.plans.filter((p) => p.active && (!p.tracks?.length || p.tracks.includes(t)) && (!p.until || endOfDay(p.until) > now));
}

// Where a student stands. Pure, so it is easy to test.
//   free    : the paywall is off
//   paid    : paid access still running
//   trial   : inside the free trial
//   expired : trial over and nothing paid
export function accessState(settings, row, now = Date.now()) {
  const p = settings.paywall;
  if (!p.on) return { allowed: true, status: 'free' };
  const paid = row?.paid_until ? Date.parse(row.paid_until) : 0;
  if (paid > now) return { allowed: true, status: 'paid', until: paid, daysLeft: Math.ceil((paid - now) / DAY) };
  const start = Math.max(Date.parse(row?.created_at) || 0, Date.parse(p.started_at) || 0);
  const trialEnd = start + p.trial_days * DAY;
  if (trialEnd > now) return { allowed: true, status: 'trial', until: trialEnd, daysLeft: Math.ceil((trialEnd - now) / DAY) };
  return { allowed: false, status: 'expired' };
}

// Students are gated. Tutors and anyone without a student record are not.
export const getAccess = cache(async (userId) => {
  const settings = await getSettings();
  if (!settings.paywall.on || !userId) return { allowed: true, status: 'free', settings, student: false };
  const { data: row } = await db().from('members').select('role, track, paid_until, created_at').eq('clerk_id', userId).maybeSingle();
  if (!row || row.role === 'tutor') return { allowed: true, status: 'free', settings, student: false };
  return { ...accessState(settings, row), settings, student: true, track: normTrack(row.track) };
});

// Adds the days (or the end date) of a plan to a student's paid access.
export function extendedUntil(current, plan, now = Date.now()) {
  const have = current ? Date.parse(current) : 0;
  if (plan.until) return new Date(Math.max(have, endOfDay(plan.until))).toISOString();
  return new Date(Math.max(have, now) + (plan.days || 0) * DAY).toISOString();
}

// Confirms a payment with Paystack and gives the student their access. Safe to call twice (the webhook and the
// return page both do): only the call that flips pending to success hands out the days.
export async function settlePayment(reference) {
  const supabase = db();
  const { data: pay } = await supabase.from('payments').select('id, clerk_id, amount, plan, status').eq('reference', reference).maybeSingle();
  if (!pay) return { ok: false, state: 'unknown' };
  if (pay.status === 'success') return { ok: true, state: 'success', already: true };

  const { ok, json } = await verify(reference);
  const d = json?.data;
  if (!ok || !d) return { ok: false, state: 'pending' };
  if (d.status !== 'success') {
    if (d.status === 'failed' || d.status === 'abandoned') await supabase.from('payments').update({ status: 'failed' }).eq('reference', reference).eq('status', 'pending');
    return { ok: false, state: d.status === 'failed' ? 'failed' : 'pending' };
  }
  if (d.amount !== pay.amount * 100 || (d.currency && d.currency !== 'NGN')) return { ok: false, state: 'mismatch' };

  const { data: won } = await supabase.from('payments').update({ status: 'success', paid_at: new Date().toISOString() })
    .eq('reference', reference).eq('status', 'pending').select('id');
  if (!won || !won.length) return { ok: true, state: 'success', already: true };

  const { data: m } = await supabase.from('members').select('paid_until').eq('clerk_id', pay.clerk_id).maybeSingle();
  await supabase.from('members').update({ paid_until: extendedUntil(m?.paid_until, pay.plan) }).eq('clerk_id', pay.clerk_id);
  return { ok: true, state: 'success' };
}