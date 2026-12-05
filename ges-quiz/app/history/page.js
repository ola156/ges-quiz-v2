import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { getMember } from '../../lib/member';
import { getHistory } from '../../lib/history';
import HistoryLinker from '../../components/HistoryLinker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'History | Instrict Quizmate', robots: { index: false, follow: false } };

const CSS = `
.hs-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--surface-line); }
.hs-list li { border-bottom: 1px solid var(--surface-line); }
.hs-row { display: flex; align-items: center; gap: 12px; padding: 14px 4px; color: var(--ink); text-decoration: none; }
a.hs-row:hover { background: var(--wash); }
.hs-row .t { flex: 1; min-width: 0; font-weight: 600; color: var(--head); overflow-wrap: anywhere; }
.hs-row .t small { display: block; margin-top: 2px; font-weight: 400; font-size: 0.85rem; color: var(--on-dark-muted); }
.hs-score { text-align: right; white-space: nowrap; }
.hs-score strong { display: block; color: var(--head); }
.hs-score small { color: var(--on-dark-muted); font-size: 0.8rem; }
.hs-tag { display: inline-block; margin-right: 6px; padding: 1px 8px; border-radius: 99px; border: 1px solid var(--surface-line); font-size: 0.72rem; font-weight: 700; color: var(--on-dark-muted); }
`;

const TYPES = [['all', 'All'], ['quiz', 'Quizzes'], ['practice', 'Practice'], ['study', 'Study']];
const NAME = { quiz: 'Quiz', practice: 'Practice', study: 'Study' };
const fmt = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
const PAGE = 30;

// Every quiz, practice and study quiz the student has done, with scores.
export default async function History({ searchParams }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const member = await getMember(userId);
  if (!member) redirect('/onboarding');

  const [all, sp] = await Promise.all([getHistory(userId), searchParams]);
  const type = TYPES.some(([k]) => k === sp?.type) ? sp.type : 'all';
  const show = Math.max(PAGE, Math.min(500, parseInt(sp?.show || String(PAGE), 10) || PAGE));
  const list = type === 'all' ? all : all.filter((x) => x.type === type);
  const scored = all.filter((x) => x.total);
  const avg = scored.length ? Math.round((scored.reduce((n, x) => n + (x.score || 0), 0) / scored.reduce((n, x) => n + x.total, 0)) * 100) : null;
  const q = (t, n) => `/history?type=${t}${n ? `&show=${n}` : ''}`;

  return (
    <div className="stack">
      <style>{CSS}</style>
      <HistoryLinker />
      <h1>History</h1>

      {all.length > 0 && (
        <div className="chips">
          <span className="chip"><strong>{all.length}</strong> activities</span>
          {avg != null && <span className="chip"><strong>{avg}%</strong> average score</span>}
        </div>
      )}

      <div className="chips">
        {TYPES.map(([k, label]) => (
          <Link key={k} href={q(k)} className="chip" style={k === type ? { fontWeight: 700, borderColor: 'var(--link)' } : undefined}>{label}</Link>
        ))}
      </div>

      {!list.length ? (
        <section className="card stack tight">
          <p className="muted">{all.length ? 'Nothing of this kind yet.' : 'Nothing here yet. Your quizzes, practice and study scores will show up here.'}</p>
          <div className="row">
            <Link href="/bank" className="btn sm">Open the question bank</Link>
            <Link href="/practice" className="btn sm ghost">Practice</Link>
          </div>
        </section>
      ) : (
        <ul className="hs-list">
          {list.slice(0, show).map((x, i) => {
            const pct = x.total && x.score != null ? Math.round((x.score / x.total) * 100) : null;
            const body = (
              <>
                <span className="t">{x.title}<small><span className="hs-tag">{NAME[x.type]}</span>{x.sub ? `${x.sub}, ` : ''}{fmt(x.at)}</small></span>
                {x.total ? (
                  <span className="hs-score"><strong>{x.score ?? 0}/{x.total}</strong><small>{pct != null ? `${pct}%` : ''}</small></span>
                ) : null}
              </>
            );
            return <li key={i}>{x.href ? <Link href={x.href} className="hs-row">{body}</Link> : <div className="hs-row">{body}</div>}</li>;
          })}
        </ul>
      )}

      {list.length > show && <Link href={q(type, show + PAGE)} className="btn ghost">Show more</Link>}
      {all.length >= 100 && <p className="muted small">Showing your newest activity of each kind.</p>}
    </div>
  );
}