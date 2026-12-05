import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { getMember } from '../../lib/member';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Practice | Instrict Quizmate' };

// Practice is your own custom practice. The ready-made public sets live in the Question bank.
export default async function Practice() {
  const { userId } = await auth();
  const member = userId ? await getMember(userId) : null;
  if (!member || member.role === 'tutor') redirect('/bank');

  return (
    <div className="stack">
      <h1>Practice</h1>

      <section className="card stack tight">
        <h2 className="card-h">Build your own practice</h2>
        <p className="muted small">Pick up to 4 subjects, how many questions, study or exam mode, and a timer. The questions are random, like the real exam.</p>
        <Link href="/practice/custom" className="btn">Start custom practice</Link>
        <Link href="/practice/leaderboard" className="text-link">See the leaderboard</Link>
      </section>

      <section className="card stack tight">
        <h2 className="card-h">Question bank</h2>
        <p className="muted small">Ready-made question sets for your exam, made by admin and tutors. Open one and practise it.</p>
        <Link href="/bank" className="btn ghost">Browse the question bank</Link>
      </section>

      <section className="card stack tight">
        <h2 className="card-h">History</h2>
        <p className="muted small">Every quiz and practice you have done, with your scores.</p>
        <Link href="/history" className="btn ghost">See my history</Link>
      </section>
    </div>
  );
}