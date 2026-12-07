import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import PracticeRunner from '../../components/PracticeRunner';
import { getMember } from '../../lib/member';
import { practiceSubjects } from '../../lib/practice';
import { courseFilter, getAcademic } from '../../lib/faculty';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Practice | Instrict Quizmate', robots: { index: false, follow: false } };

// Practice opens straight on the setup screen: pick subjects, how many questions, study or exam mode, and a timer.
export default async function Practice({ searchParams }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const member = await getMember(userId);
  if (!member) redirect('/onboarding');
  if (member.role === 'tutor') redirect('/bank');

  const [all, sp, academic] = await Promise.all([practiceSubjects(member.track, member.school), searchParams, member.track === 'university' ? getAcademic(userId) : null]);
  // University students only see the courses for their faculty, level and semester.
  const filter = academic ? await courseFilter(member, academic) : null;
  const subjects = filter ? all.filter((s) => !filter.hiddenKeys.has(s.key)) : all;
  return (
    <div className="stack pg-wide">
      <div className="row between" style={{ maxWidth: 1240, width: '100%', margin: '0 auto' }}>
        <h1>Practice</h1>
        <Link href="/leaderboard" className="text-link">Leaderboard</Link>
      </div>
      <PracticeRunner subjects={subjects} start={typeof sp?.subject === 'string' ? sp.subject : ''} userName={member.display_name || ''} track={member.track} />
    </div>
  );
}