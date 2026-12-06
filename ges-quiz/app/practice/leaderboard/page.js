import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// The leaderboard now has its own page at /leaderboard. This keeps old links working.
export default async function OldBoard({ searchParams }) {
  const sp = await searchParams;
  const parts = [];
  if (typeof sp?.subject === 'string' && sp.subject) parts.push(`b=${encodeURIComponent(`p:${sp.subject}`)}`);
  if (sp?.period === 'all') parts.push('period=all');
  redirect(`/leaderboard${parts.length ? `?${parts.join('&')}` : ''}`);
}