import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { getMember } from '../../lib/member';
import { getHistory } from '../../lib/history';
import HistoryLinker from '../../components/HistoryLinker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'History | Instrict Quizmate', robots: { index: false, follow: false } };

const CSS = `
.nf-body:has(.pg-wide) { max-width: none; }
.hs-sum { color: var(--on-dark-muted); font-size: 0.95rem; }
.hs-sum strong { color: var(--head); }
.hs-filters .fchip { text-decoration: none; display: inline-block; }
.hs-table { border-top: 1px solid var(--surface-line); }
.hs-row { display: grid; grid-template-columns: 130px minmax(0, 3fr) 110px 100px 70px; gap: 14px; align-items: center; padding: 12px 10px; border-bottom: 1px solid var(--surface-line); color: var(--on-dark); text-decoration: none; }
.hs-row.head { padding-top: 10px; padding-bottom: 10px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--on-dark-muted); }
a.hs-row:hover { background: var(--wash); }
.hs-title { min-width: 0; font-weight: 600; color: var(--head); overflow-wrap: anywhere; }
.hs-title small { display: block; margin-top: 2px; font-weight: 400; font-size: 0.85rem; color: var(--on-dark-muted); }
.hs-date { color: var(--on-dark-muted); font-size: 0.9rem; }
.hs-tag { display: inline-block; padding: 1px 10px; border-radius: 99px; border: 1px solid var(--surface-line); font-size: 0.75rem; font-weight: 700; color: var(--on-dark-muted); }
.hs-score { font-weight: 700; color: var(--head); font-variant-numeric: tabular-nums; }
.hs-pct { color: var(--on-dark-muted); font-variant-numeric: tabular-nums; }
@media (max-width: 760px) {
  .hs-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "t s" "d p"; gap: 2px 12px; }
  .hs-row.head { display: none; }
  .hs-row .hs-title { grid-area: t; }
  .hs-row .hs-score { grid-area: s; text-align: right; }
  .hs-row .hs-date { grid-area: d; }
  .hs-row .hs-type { display: none; }
  .hs-row .hs-pct { grid-area: p; text-align: right; }
}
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
    <div className="stack pg-wide">
      <style>{CSS}</style>
      <HistoryLinker />
      <div>
        <h1>History</h1>
        {all.length > 0 && (
          <p className="hs-sum"><strong>{all.length}</strong> activities{avg != null ? <>, <strong>{avg}%</strong> average score</> : ''}</p>
        )}
      </div>

      <div className="filters hs-filters">
        {TYPES.map(([k, label]) => (
          <Link key={k} href={q(k)} className={`fchip ${k === type ? 'on' : ''}`}>{label}</Link>
        ))}
      </div>

      {!list.length ? (
        <p className="muted">
          {all.length ? 'Nothing of this kind yet.' : 'Nothing here yet. Your quizzes, practice and study scores will show up here.'}{' '}
          <Link href="/practice">Start a practice</Link> or <Link href="/bank">open the question bank</Link>.
        </p>
      ) : (
        <div className="hs-table" role="table" aria-label="Your activity">
          <div className="hs-row head" role="row">
            <span>Date</span><span>Activity</span><span>Type</span><span>Score</span><span>%</span>
          </div>
          {list.slice(0, show).map((x, i) => {
            const pct = x.total && x.score != null ? Math.round((x.score / x.total) * 100) : null;
            const cells = (
              <>
                <span className="hs-date">{fmt(x.at)}</span>
                <span className="hs-title">{x.title}{x.sub ? <small>{x.sub}</small> : null}</span>
                <span className="hs-type"><span className="hs-tag">{NAME[x.type]}</span></span>
                <span className="hs-score">{x.total ? `${x.score ?? 0}/${x.total}` : ''}</span>
                <span className="hs-pct">{pct != null ? `${pct}%` : ''}</span>
              </>
            );
            return x.href
              ? <Link key={i} href={x.href} className="hs-row" role="row">{cells}</Link>
              : <div key={i} className="hs-row" role="row">{cells}</div>;
          })}
        </div>
      )}

      {list.length > show && <Link href={q(type, show + PAGE)} className="btn ghost" style={{ justifySelf: 'start' }}>Show more</Link>}
      {all.length >= 100 && <p className="muted small">Showing your newest activity of each kind.</p>}
    </div>
  );
}