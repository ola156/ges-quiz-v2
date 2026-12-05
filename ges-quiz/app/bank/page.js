import { auth } from '@clerk/nextjs/server';
import PracticeList from '../../components/PracticeList';
import { getMember, normTrack, TRACKS } from '../../lib/member';
import { getPublishedQuizzes } from '../../lib/data';
import { schoolName } from '../../lib/schools';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Question bank | Instrict Quizmate' };

// Every public question set. A student sees the sets for the exam and school they chose at sign-up:
// JAMB sets for JAMB students, and each school's sets for Post-UTME and university students.
// Sets made before exams were tagged count as University.
export default async function Bank() {
  const { userId } = await auth();
  const [member, all] = await Promise.all([userId ? getMember(userId) : null, getPublishedQuizzes()]);

  const student = member && member.role !== 'tutor' ? member : null;
  const pool = student
    ? all.filter((q) => {
        if (normTrack(q.track) !== student.track) return false;
        return !q.school || q.school === student.school;
      })
    : all;

  const items = pool.map((q) => ({
    slug: q.slug,
    title: q.title,
    course: (q.course || '').trim(),
    description: q.description || '',
    count: q.questions?.[0]?.count ?? 0,
    minutes: q.time_limit_minutes || 0,
  }));

  const label = student ? [TRACKS[student.track], student.school ? schoolName(student.school) : ''].filter(Boolean).join(', ') : '';
  return <PracticeList items={items} label={label} signedIn={Boolean(member)} track={student?.track || ''} />;
}