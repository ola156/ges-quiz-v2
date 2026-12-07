'use client';
import { useState } from 'react';

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`;
const longDate = (ymd) => new Date(`${ymd}T12:00:00+01:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
const lengthOf = (p) => (p.until ? `Access until ${longDate(p.until)}` : p.days % 30 === 0 ? `${p.days / 30} month${p.days === 30 ? '' : 's'} of access` : `${p.days} days of access`);

// The plans a student can buy. Pressing one sends them to Paystack to pay.
export default function PayPlans({ plans }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function buy(id) {
    setBusy(id);
    setError('');
    try {
      const res = await fetch('/api/pay/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId: id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'Could not start the payment. Try again.');
      window.location.href = data.url;
    } catch (e) {
      setError(e.message);
      setBusy('');
    }
  }

  return (
    <div className="stack tight">
      <div className="pp-grid">
        {plans.map((p) => (
          <div key={p.id} className="card pp-plan">
            <h2 className="card-h">{p.name}</h2>
            <p className="pp-price">{naira(p.price)}</p>
            <p className="muted small">{lengthOf(p)}</p>
            <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => buy(p.id)}>{busy === p.id ? 'Opening Paystack...' : 'Pay now'}</button>
          </div>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <style>{`
        .pp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
        .pp-plan { gap: 8px; align-content: start; }
        .pp-price { font-size: 1.9rem; font-weight: 800; color: var(--blue-dark); letter-spacing: -0.02em; }
      `}</style>
    </div>
  );
}