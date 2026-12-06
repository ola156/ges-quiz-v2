import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Custom practice now lives at /practice. This keeps old links and buttons working.
export default async function CustomPractice({ searchParams }) {
  const sp = await searchParams;
  redirect(typeof sp?.subject === 'string' && sp.subject ? `/practice?subject=${encodeURIComponent(sp.subject)}` : '/practice');
}