import Link from 'next/link';
import { createHash } from 'crypto';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../lib/supabase';
import { getMember } from '../../lib/member';
import { practiceSubjects } from '../../lib/practice';
import { getCourseBoard } from '../../lib/leaderboard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Leaderboard | Instrict Quizmate', robots: { index: false, follow: false } };

const DAY = 86400000;
const publicKey = (k) => createHash('sha256').update(String(k)).digest('hex').slice(0, 16); // same one-way key the course boards use

const CSS = `
.nf-body:has(.pg-wide) { max-width: none; }
.lb-wrap { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 28px; align-items: start; }
.lb-side { display: grid; gap: 4px; position: sticky; top: 16px; }
.lb-side h2 { margin: 0 0 6px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--on-dark-muted); }
.lb-pick { display: block; padding: 10px 12px; border-radius: 10px; color: var(--on-dark); text-decoration: none; font-weight: 600; overflow-wrap: anywhere; }
.lb-pick small { display: block; font-weight: 400; font-size: 0.78rem; color: var(--on-dark-muted); }
.lb-pick:hover { background: var(--wash); }
.lb-pick.on { background: var(--blue); color: #fff; }
.lb-pick.on small { color: #e0e7ff; }
.lb-table { border-top: 1px solid var(--surface-line); }
.lb-row { display: grid; grid-template-columns: 56px minmax(0, 3fr) minmax(0, 2fr) 110px; gap: 14px; align-items: center; padding: 12px 10px; border-bottom: 1px solid var(--surface-line); }
.lb-row.head { padding-top: 10px; padding-bottom: 10px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--on-dark-muted); }
.lb-row.me { background: var(--wash); }
.lb-n { font-variant-numeric: tabular-nums; color: var(--on-dark-muted); font-weight: 700; }
.lb-row:nth-child(-n + 4):not(.head) .lb-n { color: var(--link); }
.lb-name { min-width: 0; font-weight: 600; color: var(--head); overflow-wrap: anywhere; }
.lb-detail { min-width: 0; color: var(--on-dark-muted); font-size: 0.9rem; overflow-wrap: anywhere; }
.lb-pts { text-align: right; font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; }
.lb-filters .fchip { text-decoration: none; display: inline-block; }
.lb-boards-sm { display: none; }
@media (max-width: 860px) {
  .lb-wrap { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .lb-side { display: none; }
  .lb-boards-sm { display: block; }
  .lb-row { grid-template-columns: 40px minmax(0, 1fr) auto; }
  .lb-row .lb-detail { display: none; }
}
`;

// Boards for every subject and course the student has taken part in: custom practice and quizzes.
export default async function Leaderboard({ searchParams }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const member = await getMember(userId);
  if (!member) redirect('/onboarding');
  if (member.role === 'tutor') redirect('/dashboard');

  const sp = await searchParams;
  const supabase = db();

  // What this student has taken part in.
  const { data: links } = await supabase.from('client_links').select('client_id').eq('clerk_id', userId).limit(50);
  const clientIds = (links || []).map((l) => l.client_id);
  const [{ data: pa }, subjects, subs] = await Promise.all([
    supabase.from('practice_attempts').select('subject, subject_name, created_at').eq('clerk_id', userId).eq('track', member.track).order('created_at', { ascending: false }).limit(500),
    practiceSubjects(member.track, member.school),
    clientIds.length
      ? supabase.from('submissions').select('quiz_id, created_at').in('client_id', clientIds).order('created_at', { ascending: false }).limit(500).then((r) => r.data || [])
      : Promise.resolve([]),
  ]);

  const quizIds = [...new Set(subs.map((s) => s.quiz_id))];
  const quizCourse = new Map();
  if (quizIds.length) {
    const { data } = await supabase.from('quizzes').select('id, course, listed').in('id', quizIds);
    for (const q of data || []) if (q.course && q.listed !== false) quizCourse.set(q.id, q.course.trim());
  }

  // One entry per board, newest activity first.
  const seen = new Set();
  const boards = [];
  const push = (id, name, kind, at) => { if (!seen.has(id)) { seen.add(id); boards.push({ id, name, kind, at }); } };
  for (const r of pa || []) push(`p:${r.subject}`, r.subject_name || r.subject, 'Practice', r.created_at);
  for (const s of subs) { const c = quizCourse.get(s.quiz_id); if (c) push(`c:${c.toLowerCase()}`, c, 'Quizzes', s.created_at); }
  boards.sort((a, b) => (a.at < b.at ? 1 : -1));
  const mine = boards.length > 0;
  if (!mine) for (const s of subjects) push(`p:${s.key}`, s.name, 'Practice', '');

  const want = typeof sp?.b === 'string' ? sp.b : '';
  const current = boards.find((b) => b.id === want) || boards[0] || null;
  const period = sp?.period === 'all' ? 'all' : 'week';
  const href = (id, per) => `/leaderboard?b=${encodeURIComponent(id)}${per ? `&period=${per}` : ''}`;

  let rows = [];
  let note = '';
  if (current?.id.startsWith('p:')) {
    const key = current.id.slice(2);
    const since = period === 'all' ? '1970-01-01T00:00:00Z' : new Date(Date.now() - 7 * DAY).toISOString();
    const { data } = await supabase.rpc('practice_board', { p_track: member.track, p_subject: key, p_since: since, p_limit: 50 });
    rows = (data || []).map((r) => ({
      me: r.clerk_id === userId,
      name: r.display_name || 'Student',
      detail: `${Number(r.attempts)} practice${Number(r.attempts) === 1 ? '' : 's'}, ${r.total ? Math.round((Number(r.correct) / Number(r.total)) * 100) : 0}% right`,
      pts: `${Number(r.correct)} correct`,
    }));
    note = 'Ranked by correct answers in custom practice. More practice moves you up.';
  } else if (current) {
    const course = current.name;
    const mineKeys = new Set(clientIds.map(publicKey));
    const data = await getCourseBoard(supabase, course, 50);
    rows = data.map((r) => ({
      me: mineKeys.has(r.key),
      name: r.username || 'Student',
      detail: [r.department, r.level].filter(Boolean).join(', ') + `${r.department || r.level ? ', ' : ''}${r.sets} ${r.sets === 1 ? 'set' : 'sets'}`,
      pts: `${r.points}/${r.possible}`,
    }));
    note = 'Ranked by total points across all sets of this course.';
  }

  const list = (
    <>
      {boards.map((b) => (
        <Link key={b.id} href={href(b.id, b.id.startsWith('p:') ? period : '')} className={`lb-pick ${current?.id === b.id ? 'on' : ''}`}>
          {b.name}<small>{b.kind}</small>
        </Link>
      ))}
    </>
  );

  return (
    <div className="stack pg-wide">
      <style>{CSS}</style>
      <div className="row between">
        <h1>Leaderboard</h1>
        <Link href="/practice" className="btn sm">Start practice</Link>
      </div>

      {!boards.length ? (
        <p className="muted">No practice questions are ready for your exam yet. Check back soon.</p>
      ) : (
        <>
          <p className="muted small">{mine ? 'Boards for the subjects and courses you have taken part in.' : 'You have not taken part in anything yet. Take a practice or a quiz and your boards will show here first. Meanwhile, here are the practice subjects.'}</p>

          <div className="lb-boards-sm">
            <div className="filters">
              {boards.map((b) => (
                <Link key={b.id} href={href(b.id, b.id.startsWith('p:') ? period : '')} className={`fchip ${current?.id === b.id ? 'on' : ''}`} style={{ textDecoration: 'none' }}>{b.name}</Link>
              ))}
            </div>
          </div>

          <div className="lb-wrap">
            <nav className="lb-side" aria-label="Boards">
              <h2>{mine ? 'Your boards' : 'Subjects'}</h2>
              {list}
            </nav>

            <div className="stack tight">
              <h2 style={{ margin: 0 }}>{current.name} <span className="muted small" style={{ fontWeight: 500 }}>{current.kind}</span></h2>
              {current.id.startsWith('p:') && (
                <div className="filters lb-filters">
                  <Link href={href(current.id, 'week')} className={`fchip ${period === 'week' ? 'on' : ''}`}>This week</Link>
                  <Link href={href(current.id, 'all')} className={`fchip ${period === 'all' ? 'on' : ''}`}>All time</Link>
                </div>
              )}
              <p className="muted small">{note}</p>

              {!rows.length ? (
                <p className="muted">Nobody is on this board {current.id.startsWith('p:') && period === 'week' ? 'this week' : 'yet'}. Be the first.</p>
              ) : (
                <div className="lb-table" role="table" aria-label={`${current.name} leaderboard`}>
                  <div className="lb-row head" role="row"><span>Rank</span><span>Student</span><span>Details</span><span style={{ textAlign: 'right' }}>Score</span></div>
                  {rows.map((r, i) => (
                    <div key={i} className={`lb-row ${r.me ? 'me' : ''}`} role="row">
                      <span className="lb-n">{i + 1}</span>
                      <span className="lb-name">{r.name}{r.me ? ' (you)' : ''}</span>
                      <span className="lb-detail">{r.detail}</span>
                      <span className="lb-pts">{r.pts}</span>
                    </div>
                  ))}
                </div>
              )}
              {current.id.startsWith('p:') && <Link href={`/practice?subject=${encodeURIComponent(current.id.slice(2))}`} className="btn" style={{ justifySelf: 'start', marginTop: 8 }}>Practise {current.name}</Link>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}