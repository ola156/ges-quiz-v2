import Link from 'next/link';

const CSS = `
.ab { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 0 0 14px; padding: 10px 14px; border-radius: 12px; border: 1px solid var(--surface-line); background: var(--wash); color: var(--on-dark); font-size: 0.92rem; }
.ab.bad { border-color: var(--bad); background: rgba(248, 113, 113, 0.14); }
.ab a { font-weight: 700; white-space: nowrap; }
`;

// A slim line above the page: days left in the trial, paid access running out, or a trial that has ended.
export default function AccessBanner({ access }) {
  if (!access?.student || access.status === 'free') return null;
  const d = access.daysLeft;
  let text = '';
  let bad = false;
  if (access.status === 'trial') text = `Free trial: ${d} day${d === 1 ? '' : 's'} left.`;
  else if (access.status === 'paid' && d <= 5) text = `Your access ends in ${d} day${d === 1 ? '' : 's'}.`;
  else if (access.status === 'expired') { text = 'Your free trial has ended.'; bad = true; }
  if (!text) return null;
  return (
    <div className={`ab ${bad ? 'bad' : ''}`} role="status">
      <style>{CSS}</style>
      <span>{text}</span>
      <Link href="/pay">{access.status === 'paid' ? 'Add time' : 'See plans'}</Link>
    </div>
  );
}