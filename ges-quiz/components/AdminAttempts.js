'use client';
import { useEffect, useRef, useState } from 'react';

const RANGES = [[1, 'Today'], [7, '7 days'], [30, '30 days'], [0, 'All time']];
const TYPE_NAME = { quiz: 'Quiz', practice: 'Practice', study: 'Study quiz' };

function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(m) || m < 0) return '';
  if (m < 2) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

function Bars({ rows, total }) {
  return (
    <div className="stack tight">
      {rows.map((r) => (
        <div key={r.key} className="stack tight" style={{ gap: 4 }}>
          <div className="row between">
            <strong>{r.label}</strong>
            <span className="muted small">{r.count}{r.avg != null ? `, avg ${r.avg}%` : ''}</span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'var(--line, #e5e7eb)', overflow: 'hidden' }}>
            <div style={{ width: `${total ? Math.max(3, Math.round((r.count / total) * 100)) : 0}%`, height: '100%', background: 'var(--brand, #4f46e5)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminAttempts({ pw }) {
  const [days, setDays] = useState(7);
  const [exam, setExam] = useState('all');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const seq = useRef(0);

  async function load(d) {
    const mine = ++seq.current;
    const res = await fetch(`/api/admin/attempts?days=${d}`, { headers: { 'x-admin-password': pw } });
    const json = await res.json().catch(() => ({}));
    if (mine !== seq.current) return;
    if (!res.ok) { setErr(json.error || 'Could not load'); return; }
    if (!Array.isArray(json.byExam) || !Array.isArray(json.byType) || !Array.isArray(json.bySubject) || !Array.isArray(json.recent)) {
      setErr('The server sent an unexpected reply. Check that the file app/api/admin/attempts/route.js is the one named 5-attempts-route.js.');
      return;
    }
    setErr('');
    setData(json);
  }

  useEffect(() => { load(days); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const subjects = (data?.bySubject || []).filter((s) => exam === 'all' || s.exam === exam);
  return (
    <>
      <div className="row between">
        <div className="row">
          {RANGES.map(([d, label]) => (
            <button key={d} type="button" className={`btn sm ${days === d ? '' : 'ghost'}`} onClick={() => setDays(d)}>{label}</button>
          ))}
        </div>
        <button type="button" className="btn sm ghost" onClick={() => load(days)}>Refresh</button>
      </div>

      {err && <p className="error">{err}</p>}
      {!data && !err && <p className="muted">Loading...</p>}

      {data && (
        <>
          <section className="card stack tight">
            <div className="chips">
              <span className="chip"><strong>{data.total}</strong> attempts in total</span>
              {data.byExam.map((e) => <span key={e.key} className="chip"><strong>{e.count}</strong> {e.label}</span>)}
            </div>
            <p className="hint">Every quiz taken on the site: public and private quizzes, custom practice and study lesson quizzes.{data.truncated ? ' Showing the most recent 10,000 records per type.' : ''}</p>
          </section>

          <section className="card stack tight">
            <h2 className="sec-title">By type</h2>
            {!data.byType.length && <p className="muted small">Nothing in this period.</p>}
            <Bars rows={data.byType} total={data.total} />
          </section>

          <section className="card stack tight">
            <h2 className="sec-title">By exam</h2>
            {!data.byExam.length && <p className="muted small">Nothing in this period.</p>}
            <Bars rows={data.byExam} total={data.total} />
          </section>

          <section className="card stack tight">
            <h2 className="sec-title">By subject</h2>
            <div className="filters">
              <button type="button" className={`fchip ${exam === 'all' ? 'on' : ''}`} onClick={() => setExam('all')}>All</button>
              {data.byExam.map((e) => (
                <button key={e.key} type="button" className={`fchip ${exam === e.key ? 'on' : ''}`} onClick={() => setExam(e.key)}>{e.label} <span>{e.count}</span></button>
              ))}
            </div>
            {!subjects.length && <p className="muted small">Nothing here.</p>}
            {subjects.map((s) => (
              <div key={`${s.exam}|${s.subject}`} className="tutor-row">
                <div>
                  <strong>{s.subject}</strong>
                  <p className="muted small">{s.examLabel}{s.avg != null ? `, average ${s.avg}%` : ''}</p>
                </div>
                <span className="chip"><strong>{s.count}</strong></span>
              </div>
            ))}
          </section>

          <section className="card stack tight">
            <h2 className="sec-title">Latest attempts</h2>
            {!data.recent.length && <p className="muted small">Nothing in this period.</p>}
            {data.recent.map((r, i) => (
              <div key={i} className="tutor-row">
                <div>
                  <strong>{r.who}</strong>
                  <p className="muted small">{TYPE_NAME[r.type]}, {r.exam}, {r.subject}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {r.total ? <strong>{r.score}/{r.total}</strong> : null}
                  <p className="muted small">{ago(r.at)}</p>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}