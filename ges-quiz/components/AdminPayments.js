'use client';
import { useEffect, useState } from 'react';

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`;
const TRACKS = [['jamb', 'JAMB'], ['post_utme', 'Post-UTME'], ['university', 'University']];
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');
const NEW_PLAN = { id: '', name: '', price: 500, days: 30, until: '', tracks: [], active: true };

// The paywall switch, plans and prices, access you give by hand, and the money coming in.
export default function AdminPayments({ pw }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(false);
  const [trial, setTrial] = useState('14');
  const [plans, setPlans] = useState([]);
  const [grant, setGrant] = useState({ email: '', days: '30' });

  const headers = { 'Content-Type': 'application/json', 'x-admin-password': pw };

  async function load() {
    const res = await fetch('/api/admin/payments', { headers });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.settings) { setErr(json.error || 'Could not load.'); return; }
    setErr('');
    setData(json);
    setOn(json.settings.paywall.on);
    setTrial(String(json.settings.paywall.trial_days));
    setPlans(json.settings.plans.map((p) => ({ ...p, until: p.until || '' })));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(body, ok) {
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await fetch('/api/admin/payments', { method: 'POST', headers, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Something went wrong.');
      setMsg(ok);
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const setPlan = (i, patch) => setPlans((all) => all.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const toggleTrack = (i, t) => setPlan(i, { tracks: plans[i].tracks.includes(t) ? plans[i].tracks.filter((x) => x !== t) : [...plans[i].tracks, t] });

  function switchPaywall(next) {
    const text = next
      ? `Turn the paywall ON? Everyone who signed up before now gets a fresh ${trial}-day free trial starting today. After that, Study, Practice and the Question bank need a plan.`
      : 'Turn the paywall OFF? Everything becomes free again straight away.';
    if (window.confirm(text)) act({ action: 'saveSettings', on: next, trialDays: trial }, next ? 'Paywall is on.' : 'Paywall is off.');
  }

  if (!data) return err ? <p className="error">{err}</p> : <p className="muted">Loading...</p>;
  const s = data.stats;

  return (
    <>
      {err && <p className="error">{err}</p>}
      {msg && <p className="right">{msg}</p>}
      {!data.paystackReady && (
        <p className="card" style={{ borderLeft: '5px solid var(--red)' }}>
          <strong>Paystack is not connected.</strong> Add PAYSTACK_SECRET_KEY to your environment settings (Vercel), then redeploy. Until then students cannot pay, so keep the paywall off.
        </p>
      )}

      <section className="card stack tight">
        <h2 className="sec-title">Money in</h2>
        <div className="stats">
          <div className="stat"><strong>{naira(s.month)}</strong><span>This month</span></div>
          <div className="stat"><strong>{naira(s.total)}</strong><span>All time</span></div>
          <div className="stat"><strong>{s.payingNow}</strong><span>Paying now</span></div>
        </div>
        <p className="hint">{s.count} payment{s.count === 1 ? '' : 's'} so far. Access you give by hand is not counted as money.</p>
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">Paywall <span className={`chip ${on ? '' : 'off'}`}>{on ? 'On' : 'Off'}</span></h2>
        <p className="hint">While it is off, everything is free. When it is on, new students get the free trial, then need a plan for Study, Practice and the Question bank. Quizzes opened with a code or link stay free. Tutors are never charged here.</p>
        <label>Free trial (days)
          <input type="number" min="1" max="90" value={trial} onChange={(e) => setTrial(e.target.value)} style={{ maxWidth: 140 }} />
        </label>
        <div className="row">
          <button type="button" className="btn sm" disabled={busy} onClick={() => switchPaywall(!on)}>{on ? 'Turn paywall off' : 'Turn paywall on'}</button>
          {on && <button type="button" className="btn sm ghost" disabled={busy} onClick={() => act({ action: 'saveSettings', on: true, trialDays: trial }, 'Saved.')}>Save trial length</button>}
        </div>
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">Plans and prices</h2>
        <p className="hint">Prices are in naira. Give a plan a number of days, or an end date such as JAMB day. No exam ticked means every exam sees it. Changes affect new payments only.</p>
        {plans.map((p, i) => (
          <div key={p.id || i} className="subcard stack tight">
            <div className="grid2">
              <label>Name<input value={p.name} maxLength={40} onChange={(e) => setPlan(i, { name: e.target.value })} /></label>
              <label>Price (naira)<input type="number" min="50" value={p.price} onChange={(e) => setPlan(i, { price: e.target.value })} /></label>
              <label>Days of access<input type="number" min="0" value={p.until ? '' : p.days} disabled={Boolean(p.until)} onChange={(e) => setPlan(i, { days: e.target.value })} /></label>
              <label>Or an end date<input type="date" value={p.until} onChange={(e) => setPlan(i, { until: e.target.value })} /></label>
            </div>
            <div className="filters">
              {TRACKS.map(([k, l]) => <button key={k} type="button" className={`fchip ${p.tracks.includes(k) ? 'on' : ''}`} onClick={() => toggleTrack(i, k)}>{l}</button>)}
              <button type="button" className={`fchip ${p.active ? 'on' : ''}`} onClick={() => setPlan(i, { active: !p.active })}>{p.active ? 'Selling' : 'Paused'}</button>
              <button type="button" className="btn sm danger" onClick={() => setPlans((all) => all.filter((_, k) => k !== i))}>Remove</button>
            </div>
          </div>
        ))}
        <div className="row">
          <button type="button" className="btn sm ghost" disabled={plans.length >= 12} onClick={() => setPlans((all) => [...all, { ...NEW_PLAN }])}>Add a plan</button>
          <button type="button" className="btn sm" disabled={busy} onClick={() => act({ action: 'savePlans', plans }, 'Plans saved.')}>Save plans</button>
        </div>
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">Give someone access</h2>
        <p className="hint">For a student who paid by transfer, or someone you want to reward. Their paid time is added on top of what they have.</p>
        <div className="grid2">
          <label>Student email<input type="email" value={grant.email} onChange={(e) => setGrant({ ...grant, email: e.target.value })} /></label>
          <label>Days<input type="number" min="1" max="730" value={grant.days} onChange={(e) => setGrant({ ...grant, days: e.target.value })} /></label>
        </div>
        <button type="button" className="btn sm" disabled={busy || !grant.email.trim()} onClick={() => act({ action: 'grant', email: grant.email, days: grant.days }, 'Access added.')}>Give access</button>
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">Latest payments</h2>
        {!data.payments.length && <p className="muted small">No payments yet.</p>}
        {data.payments.map((p) => (
          <div key={p.reference} className="tutor-row">
            <div>
              <strong>{p.who}</strong>
              <p className="muted small">{p.plan?.name}{p.provider === 'manual' ? ', given by admin' : ''}, {day(p.paid_at || p.created_at)}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong>{p.provider === 'manual' ? 'Free' : naira(p.amount)}</strong>
              <p className="muted small">{p.status}</p>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}