'use client';
import { useEffect, useMemo, useState } from 'react';
import { ALL_LEVELS, SEMESTERS, semesterName } from '../lib/levels';

const EMPTY = { name: '', level: '', semester: '', facultyIds: [] };

// Faculties, and which faculty, level and semester each university course belongs to.
export default function AdminFaculties({ pw }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [facName, setFacName] = useState('');
  const [form, setForm] = useState(EMPTY); // the "add a course" form
  const [edit, setEdit] = useState(null); // { id, level, semester, facultyIds }
  const [find, setFind] = useState('');
  const [only, setOnly] = useState('all'); // all | untagged
  const [busy, setBusy] = useState(false);

  const headers = { 'Content-Type': 'application/json', 'x-admin-password': pw };

  async function load() {
    const res = await fetch('/api/admin/faculties', { headers });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(json.faculties) || !Array.isArray(json.courses)) { setErr(json.error || 'Could not load.'); return; }
    setErr('');
    setData(json);
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(body, done) {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/admin/faculties', { method: 'POST', headers, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Something went wrong.');
      if (done) done();
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const nameOf = (id) => data?.faculties.find((f) => f.id === id)?.name || '';
  const courses = useMemo(() => {
    const f = find.trim().toLowerCase();
    return (data?.courses || [])
      .filter((c) => !f || c.name.toLowerCase().includes(f))
      .filter((c) => only === 'all' || !c.facultyIds.length);
  }, [data, find, only]);

  const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const Fields = ({ v, set }) => (
    <div className="stack tight">
      <div className="stack tight">
        <strong className="small">Faculties that take this course</strong>
        <div className="filters">
          {(data?.faculties || []).map((f) => (
            <button key={f.id} type="button" className={`fchip ${v.facultyIds.includes(f.id) ? 'on' : ''}`} onClick={() => set({ ...v, facultyIds: toggle(v.facultyIds, f.id) })}>{f.name}</button>
          ))}
          {!data?.faculties.length && <span className="hint">Add a faculty first.</span>}
        </div>
        <span className="hint">Pick none to show it to every faculty.</span>
      </div>
      <div className="grid2">
        <label>Semester
          <select value={v.semester} onChange={(e) => set({ ...v, semester: e.target.value })}>
            <option value="">Both semesters</option>
            {SEMESTERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label>Level
          <select value={v.level} onChange={(e) => set({ ...v, level: e.target.value })}>
            <option value="">Every level</option>
            {ALL_LEVELS.map((l) => <option key={l} value={l}>{l} level</option>)}
          </select>
        </label>
      </div>
    </div>
  );

  if (!data) return err ? <p className="error">{err}</p> : <p className="muted">Loading...</p>;

  return (
    <>
      {err && <p className="error">{err}</p>}
      {msg && <p className="right">{msg}</p>}

      <section className="card stack tight">
        <h2 className="sec-title">Faculties</h2>
        <p className="hint">Students pick their faculty when they sign up. Courses are grouped by faculty behind the scenes.</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); act({ action: 'addFaculty', name: facName }, () => { setFacName(''); setMsg('Faculty added.'); }); }}>
          <input style={{ flex: '1 1 220px', width: 'auto' }} value={facName} onChange={(e) => setFacName(e.target.value)} maxLength={80} placeholder="e.g. Faculty of Science" aria-label="New faculty name" />
          <button className="btn sm" disabled={busy || !facName.trim()}>Add faculty</button>
        </form>
        {!data.faculties.length && <p className="muted small">No faculties yet.</p>}
        {data.faculties.map((f) => (
          <div key={f.id} className="tutor-row">
            <div>
              <strong>{f.name}</strong>{f.hidden ? <span className="chip off" style={{ marginLeft: 8 }}>Hidden</span> : null}
              <p className="muted small">{f.students} student{f.students === 1 ? '' : 's'}, {data.courses.filter((c) => c.facultyIds.includes(f.id)).length} courses</p>
            </div>
            <div className="row">
              <button type="button" className="btn sm ghost" disabled={busy} onClick={() => { const n = window.prompt('New name for this faculty', f.name); if (n && n.trim() && n.trim() !== f.name) act({ action: 'renameFaculty', id: f.id, name: n }); }}>Rename</button>
              <button type="button" className="btn sm ghost" disabled={busy} onClick={() => act({ action: 'hideFaculty', id: f.id, hidden: !f.hidden })}>{f.hidden ? 'Show' : 'Hide'}</button>
              <button type="button" className="btn sm danger" disabled={busy} onClick={() => { if (window.confirm(`Delete ${f.name}? Its courses stay, but lose this faculty. Students who picked it will be asked again.`)) act({ action: 'deleteFaculty', id: f.id }); }}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">Add a course</h2>
        <p className="hint">The lessons and questions are added under Study. A course added here shows up there, ready for content.</p>
        <form className="stack tight" onSubmit={(e) => { e.preventDefault(); act({ action: 'addCourse', ...form }, () => { setForm(EMPTY); setMsg('Course added. Open Study to add its lessons.'); }); }}>
          <label>Course name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} placeholder="e.g. CHM 101 General Chemistry" />
          </label>
          <Fields v={form} set={setForm} />
          <button className="btn" disabled={busy || !form.name.trim()}>Add course</button>
        </form>
      </section>

      <section className="card stack tight">
        <h2 className="sec-title">University courses <span className="chip">{data.courses.length}</span></h2>
        <div className="row">
          <input style={{ flex: '1 1 220px', width: 'auto' }} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search courses" aria-label="Search courses" />
          <button type="button" className={`fchip ${only === 'all' ? 'on' : ''}`} onClick={() => setOnly('all')}>All</button>
          <button type="button" className={`fchip ${only === 'untagged' ? 'on' : ''}`} onClick={() => setOnly('untagged')}>No faculty set <span>{data.courses.filter((c) => !c.facultyIds.length).length}</span></button>
        </div>
        {!courses.length && <p className="muted small">No courses here.</p>}
        {courses.map((c) => {
          const open = edit?.id === c.id;
          const line = [c.facultyIds.length ? c.facultyIds.map(nameOf).filter(Boolean).join(', ') : 'Every faculty', c.semester ? semesterName(c.semester) : 'Both semesters', c.level ? `${c.level} level` : 'Every level'].join(' | ');
          return (
            <div key={c.id} className="stack tight" style={{ paddingBottom: 8, borderBottom: '1px solid var(--line)' }}>
              <div className="tutor-row">
                <div>
                  <strong>{c.name}</strong>{!c.published ? <span className="chip off" style={{ marginLeft: 8 }}>Hidden</span> : null}
                  <p className="muted small">{line}</p>
                </div>
                <button type="button" className="btn sm ghost" onClick={() => setEdit(open ? null : { id: c.id, level: c.level || '', semester: c.semester || '', facultyIds: c.facultyIds })}>{open ? 'Close' : 'Edit'}</button>
              </div>
              {open && (
                <div className="subcard stack tight">
                  <Fields v={edit} set={setEdit} />
                  <button type="button" className="btn sm" disabled={busy} onClick={() => act({ action: 'saveCourse', ...edit }, () => { setEdit(null); setMsg('Saved.'); })}>Save</button>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </>
  );
}