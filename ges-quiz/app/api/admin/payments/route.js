import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { revalidateTag } from 'next/cache';
import { db } from '../../../../lib/supabase';
import { isAdmin } from '../../../../lib/admin';
import { DEFAULT_SETTINGS, extendedUntil } from '../../../../lib/access';
import { paystackReady } from '../../../../lib/paystack';

const deny = () => NextResponse.json({ error: 'Wrong password' }, { status: 401 });
const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const TRACKS = ['jamb', 'post_utme', 'university'];

async function loadSettings() {
  const { data } = await db().from('app_settings').select('key, value').in('key', ['paywall', 'plans']);
  const m = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  return {
    paywall: { ...DEFAULT_SETTINGS.paywall, ...(m.paywall || {}) },
    plans: Array.isArray(m.plans) && m.plans.length ? m.plans : DEFAULT_SETTINGS.plans,
  };
}

// Settings, plans, money in, and the latest payments.
export async function GET(req) {
  if (!(await isAdmin(req))) return deny();
  const supabase = db();
  const [settings, { data: paid }, { data: latest }, paying] = await Promise.all([
    loadSettings(),
    supabase.from('payments').select('amount, paid_at, provider').eq('status', 'success').order('paid_at', { ascending: false }).limit(5000),
    supabase.from('payments').select('reference, clerk_id, amount, plan, status, provider, created_at, paid_at').order('created_at', { ascending: false }).limit(40),
    supabase.from('members').select('clerk_id', { count: 'exact', head: true }).eq('role', 'student').gt('paid_until', new Date().toISOString()),
  ]);

  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const real = (paid || []).filter((p) => p.provider !== 'manual');
  const stats = {
    total: real.reduce((n, p) => n + p.amount, 0),
    month: real.filter((p) => p.paid_at && new Date(p.paid_at) >= monthStart).reduce((n, p) => n + p.amount, 0),
    count: real.length,
    payingNow: paying.count || 0,
  };

  const ids = [...new Set((latest || []).map((p) => p.clerk_id))];
  const names = new Map();
  if (ids.length) {
    const { data } = await supabase.from('members').select('clerk_id, display_name, email').in('clerk_id', ids);
    for (const m of data || []) names.set(m.clerk_id, m.display_name || m.email || '');
  }
  return NextResponse.json({
    paystackReady: paystackReady(),
    settings,
    stats,
    payments: (latest || []).map((p) => ({ ...p, who: names.get(p.clerk_id) || 'Student' })),
  });
}

const cleanPlan = (p, i) => {
  const name = typeof p?.name === 'string' ? p.name.trim().slice(0, 40) : '';
  const price = Math.round(Number(p?.price));
  const days = Math.round(Number(p?.days) || 0);
  const until = typeof p?.until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.until) ? p.until : null;
  if (!name) return { error: `Plan ${i + 1} needs a name.` };
  if (!(price >= 50 && price <= 500000)) return { error: `${name}: the price must be between 50 and 500,000 naira.` };
  if (!(days >= 1 && days <= 730) && !until) return { error: `${name}: give it a number of days or an end date.` };
  const id = typeof p?.id === 'string' && /^[a-z0-9-]{2,40}$/.test(p.id) ? p.id : `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'plan'}-${Math.random().toString(36).slice(2, 6)}`;
  return { plan: { id, name, price, days: until ? 0 : days, until, tracks: (Array.isArray(p?.tracks) ? p.tracks : []).filter((t) => TRACKS.includes(t)), active: p?.active !== false } };
};

export async function POST(req) {
  if (!(await isAdmin(req))) return deny();
  let b;
  try { b = await req.json(); } catch { return bad('Bad request'); }
  const supabase = db();

  if (b.action === 'saveSettings') {
    const trial = Math.round(Number(b.trialDays));
    if (!(trial >= 1 && trial <= 90)) return bad('The trial can be 1 to 90 days.');
    const cur = (await loadSettings()).paywall;
    const on = Boolean(b.on);
    // Turning the paywall on starts the clock: students who signed up before now get a fresh trial from today.
    const started_at = on && (!cur.on || !cur.started_at) ? new Date().toISOString() : cur.started_at;
    const { error } = await supabase.from('app_settings').upsert({ key: 'paywall', value: { on, trial_days: trial, started_at }, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) return bad('Could not save.', 500);
    revalidateTag('settings');
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'savePlans') {
    const list = Array.isArray(b.plans) ? b.plans.slice(0, 12) : [];
    if (!list.length) return bad('Keep at least one plan.');
    const plans = [];
    for (let i = 0; i < list.length; i++) {
      const r = cleanPlan(list[i], i);
      if (r.error) return bad(r.error);
      plans.push(r.plan);
    }
    if (new Set(plans.map((p) => p.id)).size !== plans.length) return bad('Two plans have the same id. Rename one.');
    const { error } = await supabase.from('app_settings').upsert({ key: 'plans', value: plans, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) return bad('Could not save.', 500);
    revalidateTag('settings');
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'grant') {
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 200) : '';
    const days = Math.round(Number(b.days));
    if (!email) return bad('Type the student email.');
    if (!(days >= 1 && days <= 730)) return bad('Give between 1 and 730 days.');
    const { data: m } = await supabase.from('members').select('clerk_id, paid_until, role').eq('email', email).eq('role', 'student').maybeSingle();
    if (!m) return bad('No student has that email.', 404);
    const plan = { id: 'manual', name: 'Access given by admin', price: 0, days, until: null };
    const until = extendedUntil(m.paid_until, plan);
    const { error } = await supabase.from('members').update({ paid_until: until }).eq('clerk_id', m.clerk_id);
    if (error) return bad('Could not save.', 500);
    await supabase.from('payments').insert({ id: randomUUID(), clerk_id: m.clerk_id, reference: `manual_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, amount: 0, plan, status: 'success', provider: 'manual', paid_at: new Date().toISOString() });
    return NextResponse.json({ ok: true, until });
  }

  return bad('Unknown action');
}