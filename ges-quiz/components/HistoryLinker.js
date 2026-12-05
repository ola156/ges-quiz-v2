'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Tells the server which browser this student has been using, so older quiz scores from this browser show in History.
export default function HistoryLinker() {
  const router = useRouter();
  useEffect(() => {
    let id = null;
    try { id = localStorage.getItem('clientId'); } catch {}
    if (!id) return;
    fetch('/api/history/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: id }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.changed) router.refresh(); })
      .catch(() => {});
  }, [router]);
  return null;
}