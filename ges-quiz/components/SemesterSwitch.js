'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SEMESTERS } from '../lib/levels';

// Two buttons: first or second semester. The Study list changes at once.
export default function SemesterSwitch({ value }) {
  const router = useRouter();
  const [cur, setCur] = useState(value || '');
  const [busy, setBusy] = useState(false);

  async function pick(k) {
    if (busy || k === cur) return;
    setBusy(true);
    const before = cur;
    setCur(k);
    try {
      const res = await fetch('/api/me/semester', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ semester: k }) });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setCur(before);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="filters" role="radiogroup" aria-label="Semester">
      {SEMESTERS.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={cur === k} className={`fchip ${cur === k ? 'on' : ''}`} disabled={busy} onClick={() => pick(k)}>{l}</button>
      ))}
    </div>
  );
}