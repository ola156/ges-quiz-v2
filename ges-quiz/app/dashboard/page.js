import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import CodeBox from '../../components/CodeBox';
import MathText from '../../components/MathText';
import { getMember, getTutorAccount, tutorStatus, tutorReady, TRACKS } from '../../lib/member';
import { schoolName } from '../../lib/schools';
import { listSubjects, getProgress, flatten, isDone, statusText } from '../../lib/study';
import { getHistory } from '../../lib/history';
import { courseFilter, getAcademic } from '../../lib/faculty';
import { db } from '../../lib/supabase';
import { examState, lagos } from '../../lib/exam';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard | Instrict Quizmate', robots: { index: false, follow: false } };

export default async function Dashboard() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const member = await getMember(userId);
  if (!member) redirect('/onboarding');

  return (
    <div className="stack">
      {member.role === 'tutor' ? <TutorView member={member} userId={userId} /> : <StudentView member={member} userId={userId} />}
    </div>
  );
}

// "2 days ago" for the line under the Continue row.
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(m) || m < 0) return '';
  if (m < 2) return 'just now';
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return d < 14 ? `${d} day${d === 1 ? '' : 's'} ago` : 'a while ago';
}

// Where the student should pick up: the subtopic touched most recently if it is not done yet.
// If that one is done, the next unfinished one in the same subject. A new student starts at the first.
function resumePoint(subjects, progress) {
  const flat = subjects.flatMap((sj) => flatten(sj).map((s) => ({ sj, s, p: progress[s.id] })));
  const last = flat
    .filter((x) => x.p?.updated_at)
    .sort((a, b) => new Date(b.p.updated_at) - new Date(a.p.updated_at))[0];
  if (last && !isDone(last.p)) return { ...last, label: 'Continue where you stopped' };
  if (last) {
    const same = flat.filter((x) => x.sj.id === last.sj.id);
    const at = same.indexOf(last);
    const nxt = same.slice(at + 1).find((x) => !isDone(x.p)) || same.find((x) => !isDone(x.p));
    if (nxt) return { ...nxt, label: 'Up next' };
  }
  const first = flat.find((x) => !isDone(x.p));
  return first ? { ...first, label: last ? 'Up next' : 'Start here' } : null;
}

const CSS = `
.db{display:grid;gap:16px}
.db-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:10px}
.db-top h1{margin:0}
.db-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.db-stat{display:grid;gap:2px;padding:14px 16px}
.db-stat span{font-size:.82rem;font-weight:600;color:var(--muted)}
.db-stat strong{font-size:1.8rem;line-height:1.1;color:var(--ink)}
.db-stat em{font-style:normal;font-size:.78rem;color:var(--muted)}
.db-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.db-tile{display:grid;gap:4px;padding:16px;text-decoration:none;color:inherit;border:1px solid color-mix(in srgb,currentColor 16%,transparent);border-radius:12px;background:color-mix(in srgb,currentColor 4%,transparent)}
.db-tile:hover{border-color:color-mix(in srgb,currentColor 40%,transparent)}
.db-tile strong{font-size:1.02rem}
.db-tile span{font-size:.82rem;color:var(--muted)}
.db-tile.main{grid-column:span 2;background:var(--ink);color:var(--bg,#fff);border-color:transparent}
.db-tile.main span{color:inherit;opacity:.8}
.db-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start}
.db-col{display:grid;gap:16px;min-width:0}
.db-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:10px 0;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent);text-decoration:none;color:inherit}
.db-row:first-of-type{border-top:0}
.db-row small{grid-column:1/-1;color:var(--muted)}
.db-bar{height:8px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden;grid-column:1/-1}
.db-bar i{display:block;height:100%;background:var(--ink);border-radius:99px}
.db-bar i.low{background:var(--red,#c0392b)}
.db-act{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:9px 0;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent)}
.db-act:first-of-type{border-top:0}
.db-act small{color:var(--muted)}
@media(max-width:900px){.db-grid{grid-template-columns:1fr}.db-stats,.db-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const lagosDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });

async function StudentView({ member, userId }) {
  const uni = member.track === 'university';
  const academic = uni ? await getAcademic(userId) : null;
  const [all0, filter, items] = await Promise.all([
    listSubjects(member.track, member.school),
    uni ? courseFilter(member, academic) : null,
    getHistory(userId).catch(() => []),
  ]);
  const subjects = filter ? all0.filter((x) => !filter.hiddenIds.has(x.id)) : all0;
  const progress = subjects.length ? await getProgress(userId) : {};
  const track = TRACKS[member.track] || 'your exam';
  const detail = [schoolName(member.school), academic?.faculty, member.department, member.class_level ? `${member.class_level} level` : null].filter(Boolean).join(', ');

  const rows = subjects.map((sj) => {
    const flat = flatten(sj);
    return { sj, total: flat.length, done: flat.filter((x) => isDone(progress[x.id])).length };
  });
  const totalLessons = rows.reduce((n, r) => n + r.total, 0);
  const doneLessons = rows.reduce((n, r) => n + r.done, 0);
  const resume = subjects.length ? resumePoint(subjects, progress) : null;

  // Scores from practice and quizzes (study lesson quizzes are counted in study progress instead).
  const scored = items.filter((x) => x.type !== 'study' && x.total > 0);
  const answered = scored.reduce((n, x) => n + x.total, 0);
  const correct = scored.reduce((n, x) => n + x.score, 0);
  const avg = pc(correct, answered);
  const weekAgo = Date.now() - 7 * 86400000;
  const days = new Set(items.filter((x) => new Date(x.at).getTime() >= weekAgo).map((x) => lagosDay(x.at))).size;

  const bySubject = new Map();
  for (const x of scored) {
    const key = (x.type === 'practice' ? x.title : x.sub || x.title).trim();
    const e = bySubject.get(key) || { name: key, correct: 0, total: 0, tries: 0 };
    e.correct += x.score; e.total += x.total; e.tries += 1;
    bySubject.set(key, e);
  }
  const perf = [...bySubject.values()].map((e) => ({ ...e, pct: pc(e.correct, e.total) })).sort((a, b) => a.pct - b.pct).slice(0, 6);
  const recent = items.slice(0, 6);
  const mock = member.track === 'jamb';

  return (
    <div className="db">
      <style>{CSS}</style>
      <header className="db-top">
        <div>
          <h1>{member.display_name ? `Welcome, ${member.display_name}` : 'Welcome'}</h1>
          <p className="muted">{uni ? 'Preparing for' : 'Enrolled for'} {track}{detail ? `: ${detail}` : ''}</p>
        </div>
        <Link href="/history" className="btn sm ghost">View history</Link>
      </header>

      <div className="db-stats">
        <div className="card db-stat"><span>Questions answered</span><strong>{answered.toLocaleString('en-NG')}</strong><em>in practice and quizzes</em></div>
        <div className="card db-stat"><span>Average score</span><strong>{answered ? `${avg}%` : '-'}</strong><em>{answered ? `${correct} of ${answered} correct` : 'take a practice to see it'}</em></div>
        <div className="card db-stat"><span>Study progress</span><strong>{totalLessons ? `${pc(doneLessons, totalLessons)}%` : '-'}</strong><em>{totalLessons ? `${doneLessons} of ${totalLessons} lessons` : 'no lessons yet'}</em></div>
        <div className="card db-stat"><span>Active this week</span><strong>{days}</strong><em>{days === 1 ? 'day' : 'days'} of 7</em></div>
      </div>

      <div className="db-grid">
        <div className="db-col">
          {resume ? (
            <Link href={`/study/${resume.sj.exam}/${resume.sj.id}/${resume.s.id}`} className="dh-resume">
              <span className="dh-resume-text">
                <span className="dh-label">{resume.label}</span>
                <strong className="dh-resume-title"><MathText text={resume.s.title} /></strong>
                <span className="dh-resume-sub"><MathText text={resume.sj.name} />. <MathText text={resume.s.topicTitle} /></span>
                <span className="dh-resume-status">
                  {statusText(resume.p)}
                  {resume.p?.updated_at && resume.label !== 'Up next' ? `. Last studied ${ago(resume.p.updated_at)}` : ''}
                </span>
              </span>
              <span className="dh-resume-go" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14 M13 6l6 6-6 6" /></svg>
              </span>
            </Link>
          ) : subjects.length ? (
            <p className="dh-finished">You have finished every lesson. Open any subject to revise.</p>
          ) : null}

          
          <section className="card stack tight">
            <h2 className="sec-title">Score by subject</h2>
            {!perf.length && <p className="muted small">Finish a practice or quiz and your weakest subjects show up here.</p>}
            <div>
              {perf.map((e) => (
                <div key={e.name} className="db-row">
                  <strong>{e.name}</strong>
                  <span className="muted small">{e.pct}%</span>
                  <span className="db-bar"><i className={e.pct < 50 ? 'low' : ''} style={{ width: `${e.pct}%` }} /></span>
                  <small>{e.tries} {e.tries === 1 ? 'attempt' : 'attempts'}, {e.total} questions{e.pct < 50 ? '. Needs more work' : ''}</small>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="db-col">
        
          <section className="card stack tight">
            <label className="dh-label" htmlFor="home-code">Have a code?</label>
            <CodeBox variant="line" />
          </section>
        </div>
      </div>
    </div>
  );
}

async function TutorView({ member }) {
  const account = await getTutorAccount(member.clerk_id);
  const status = tutorStatus(account);
  const number = String(process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || '').replace(/\D/g, '');
  const text = `Hello, please activate my tutor account on Instrict Quizmate.${member.email ? ` My email is ${member.email}.` : ''}`;
  const wa = number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : '';

  const { data: exams } = await db()
    .from('quizzes')
    .select('id, slug, title, opens_at, closes_at, created_at, questions(count), submissions(count)')
    .eq('tutor_id', member.clerk_id)
    .order('created_at', { ascending: false });
  const ready = tutorReady(member);
  const canCreate = (status === 'active' || status === 'trial') && ready;
  const teaches = (member.tracks || []).map((t) => TRACKS[t]).filter(Boolean).join(', ');
  const schoolsLine = (member.schools || []).map(schoolName).join(', ');

  return (
    <>
      <h1>{member.display_name ? `Welcome, ${member.display_name}` : 'Welcome'}</h1>
      {member.centre && <p className="muted">{member.centre}</p>}
      {teaches && <p className="muted small">{teaches}{schoolsLine ? `. ${schoolsLine}` : ''}</p>}

      {!ready && (
        <section className="card stack tight">
          <h2 className="card-h">Finish setting up your account</h2>
          <p className="muted small">Tell us what you teach and which school, so your exams are filed in the right place.</p>
          <Link href="/onboarding?edit=1" className="btn">Finish setting up</Link>
        </section>
      )}

      {status === 'trial' && (
        <p className="card small">Your first exam is free. After it, message us on WhatsApp to activate your account.</p>
      )}
      {status === 'locked' && (
        <section className="card stack tight">
          <h2 className="card-h">Your free session has been used</h2>
          <p className="muted small">Message us on WhatsApp and we will activate your account. You can still open your exam and download its results.</p>
          {wa ? <a className="btn wa" href={wa} target="_blank" rel="noreferrer">Message us on WhatsApp</a> : null}
        </section>
      )}

      <section className="stack tight">
        <div className="row between">
          <h2>Newest exams</h2>
          {canCreate && <Link href="/dashboard/exams/new" className="btn sm">Create an exam</Link>}
        </div>
        {!exams?.length && (
          <p className="muted small">
            {canCreate
              ? 'You have no exams yet. Create one, give students the link or code, and their results appear here as they finish. Students never need an account.'
              : 'You have no exams.'}
          </p>
        )}
        {(exams || []).slice(0, 3).map((x) => {
          const state = examState(x);
          return (
            <div key={x.id} className="card stack tight">
              <strong>{x.title}</strong>
              <div className="chips">
                <span className="chip">{state === 'open' ? 'Open' : state === 'scheduled' ? `Opens ${lagos(x.opens_at)}` : 'Closed'}</span>
                <span className="chip">{x.questions?.[0]?.count ?? 0} questions</span>
                <span className="chip">{x.submissions?.[0]?.count ?? 0} handed in</span>
                <span className="chip">Code: {x.slug}</span>
              </div>
              <div className="row">
                <Link href={`/dashboard/exams/${x.id}`} className="btn sm">Manage</Link>
                <Link href={`/dashboard/exams/${x.id}/results`} className="btn sm ghost">Results</Link>
              </div>
            </div>
          );
        })}
        {(exams?.length || 0) > 3 && <Link href="/dashboard/exams" className="text-link">See all {exams.length} exams</Link>}
      </section>

    </>
  );
}