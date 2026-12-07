import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { getMember } from '../../lib/member';
import PayScreen from '../../components/PayScreen';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Plans | Instrict Quizmate', robots: { index: false, follow: false } };

export default async function Pay() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const member = await getMember(userId);
  if (!member) redirect('/onboarding');
  if (member.role === 'tutor') redirect('/dashboard');
  return <PayScreen userId={userId} track={member.track} />;
}