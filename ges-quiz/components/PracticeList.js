'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import CodeBox from './CodeBox';

// The frame around signed-in pages keeps text pages in a narrow column. The question bank is a table, so it takes the full width.
const CSS = `
.nf-body:has(.pg-wide) { max-width: none; }
.qb-bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.qb-search { position: relative; flex: 1 1 260px; min-width: 0; }
.qb-search input { width: 100%; padding-right: 40px; }
.qb-search button { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: #6b7280; font-size: 1.3rem; cursor: pointer; }
.qb-bar select { flex: 0 1 260px; width: auto; min-width: 150px; }
.qb-count { color: var(--on-dark-muted); font-size: 0.9rem; white-space: nowrap; }
.qb-table { border-top: 1px solid var(--surface-line); }
.qb-row { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) 110px 90px 96px; gap: 14px; align-items: center; padding: 12px 10px; border-bottom: 1px solid var(--surface-line); }
.qb-row.head { padding-top: 10px; padding-bottom: 10px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--on-dark-muted); }
.qb-row:not(.head):hover { background: var(--wash); }
.qb-title { min-width: 0; font-weight: 600; color: var(--head); overflow-wrap: anywhere; }
.qb-title small { display: block; margin-top: 2px; font-weight: 400; font-size: 0.85rem; color: var(--on-dark-muted); }
.qb-cell { min-width: 0; color: var(--on-dark); overflow-wrap: anywhere; }
.qb-cell a { color: var(--link); text-decoration: none; }
.qb-cell a:hover { text-decoration: underline; }
.qb-go { justify-self: end; }
.qb-code summary { cursor: pointer; font-weight: 600; color: var(--link); }
@media (max-width: 760px) {
  .qb-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "t go" "c go" "m go"; gap: 2px 12px; }
  .qb-row.head { display: none; }
  .qb-row .qb-title { grid-area: t; }
  .qb-row .c-course { grid-area: c; font-size: 0.85rem; color: var(--on-dark-muted); }
  .qb-row .c-count, .qb-row .c-time { display: none; }
  .qb-row .c-meta { grid-area: m; font-size: 0.85rem; color: var(--on-dark-muted); }
  .qb-row .qb-go { grid-area: go; }
}
@media (min-width: 761px) { .c-meta { display: none; } }
`;

export default function PracticeList({ items, label, track }) {
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');

  const courses = useMemo(
    () => [...new Set(items.map((x) => x.course || 'Other sets'))].sort((a, b) => (a === 'Other sets') - (b === 'Other sets') || a.localeCompare(b)),
    [items],
  );

  const rows = useMemo(() => {
    const f = q.trim().toLowerCase();
    return items
      .filter((x) => !course || (x.course || 'Other sets') === course)
      .filter((x) => !f || [x.title, x.course, x.description].some((v) => (v || '').toLowerCase().includes(f)))
      .sort((a, b) => (a.course || '~').localeCompare(b.course || '~') || a.title.localeCompare(b.title));
  }, [items, q, course]);

  return (
    <div className="stack pg-wide">
      <style>{CSS}</style>
      <div>
        <h1>Question bank</h1>
        <p className="muted small">{label ? `Public question sets for ${label}.` : 'Public question sets.'} Open any set to practise it.</p>
      </div>

      <div className="qb-bar">
        <div className="qb-search">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by course, title or topic" aria-label="Search the question bank" />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search">&times;</button>}
        </div>
        {courses.length > 1 && (
          <select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Filter by course">
            <option value="">All courses</option>
            {courses.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <span className="qb-count">{rows.length} {rows.length === 1 ? 'set' : 'sets'}</span>
      </div>

      <details className="qb-code">
        <summary>Have a code or link?</summary>
        <div style={{ marginTop: 10, maxWidth: 480 }}><CodeBox /></div>
      </details>

      {!items.length && (
        <p className="muted">
          {track && track !== 'university'
            ? 'There are no public question sets for your exam yet. Study mode is ready, and you can still open a quiz with a code.'
            : 'No public question sets yet. Check back soon.'}
        </p>
      )}
      {items.length > 0 && !rows.length && <p className="muted">Nothing matches that search.</p>}

      {rows.length > 0 && (
        <div className="qb-table" role="table" aria-label="Question sets">
          <div className="qb-row head" role="row">
            <span role="columnheader">Set</span>
            <span role="columnheader">Course</span>
            <span role="columnheader">Questions</span>
            <span role="columnheader">Time</span>
            <span role="columnheader" />
          </div>
          {rows.map((x) => (
            <div key={x.slug} className="qb-row" role="row">
              <span className="qb-title" role="cell">{x.title}</span>
              <span className="qb-cell c-course" role="cell">
                {x.course ? <Link href={`/course/${encodeURIComponent(x.course)}`}>{x.course}</Link> : 'Other sets'}
              </span>
              <span className="qb-cell c-count" role="cell">{x.count}</span>
              <span className="qb-cell c-time" role="cell">{x.minutes ? `${x.minutes} min` : 'No limit'}</span>
              <span className="qb-cell c-meta">{[`${x.count} questions`, x.minutes ? `${x.minutes} min` : 'No limit'].join(' · ')}</span>
              <Link href={`/quiz/${x.slug}`} className="btn sm qb-go">Start</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}