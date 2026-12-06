'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Rich from './Rich';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const MAX = 100; // per subject
const MAX_SUBJECTS = 4;
const MAX_TOTAL = 200;
const JAMB_MINUTES = 120; // the real JAMB sitting: 180 questions in 2 hours
const clock = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const isEnglish = (s) => s.key === 'english' || /^english/i.test(s.name);
const grade = (p) => (p >= 70 ? 'A' : p >= 60 ? 'B' : p >= 50 ? 'C' : p >= 45 ? 'D' : p >= 40 ? 'E' : 'F');

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const CSS = `
.nf-body:has(.cbt) { max-width: none; }
.cbt { width: 100%; max-width: 1240px; margin: 0 auto; display: grid; gap: 14px; }

/* ----- setup ----- */
.cs { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; align-items: start; }
.cs-h { margin: 0 0 4px; font-size: 0.78rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--on-dark-muted); }
.cs-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; }
.cs-tile { position: relative; display: grid; gap: 2px; text-align: left; font: inherit; padding: 14px 16px; border-radius: 14px; border: 2px solid var(--surface-line); background: transparent; color: var(--on-dark); cursor: pointer; }
.cs-tile strong { color: var(--head); padding-right: 24px; overflow-wrap: anywhere; }
.cs-tile span { font-size: 0.82rem; color: var(--on-dark-muted); }
.cs-tile:hover:not(:disabled) { background: var(--wash); }
.cs-tile.on { border-color: var(--blue); background: rgba(79, 70, 229, 0.22); }
.cs-tile.on::after { content: '\\2713'; position: absolute; top: 10px; right: 14px; color: var(--ok); font-weight: 800; }
.cs-tile:disabled { cursor: not-allowed; }
.cs-tile.off { opacity: 0.45; cursor: not-allowed; }
.cs-side { position: sticky; top: 16px; gap: 14px; }
.cs-side h2 { margin: 0; font-size: 0.8rem; color: var(--muted); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.cs-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cs-seg button, .cs-chip { font: inherit; font-weight: 600; padding: 9px 10px; border-radius: 10px; border: 1.5px solid var(--line); background: #fff; color: var(--ink); cursor: pointer; }
.cs-seg button.on, .cs-chip.on { border-color: var(--blue); background: var(--tint); color: var(--blue-dark); }
.cs-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.cs-chip { padding: 6px 12px; font-size: 0.85rem; }
.cs-count { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cs-count span { min-width: 0; font-weight: 600; font-size: 0.92rem; overflow-wrap: anywhere; }
.cs-count input { width: 84px; padding: 8px 10px; text-align: center; }
.cs-radio { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; border: 1.5px solid var(--line); cursor: pointer; font-size: 0.92rem; font-weight: 600; color: var(--ink); background: #fff; }
.cs-radio.on { border-color: var(--blue); background: var(--tint); }
.cs-radio input { width: auto; margin: 0; }
.cs-sum { padding: 10px 12px; border-radius: 10px; background: var(--tint); color: var(--blue-dark); font-weight: 700; font-size: 0.92rem; }
.cs-real { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px 16px; border-radius: 14px; border: 2px dashed var(--ghost-line); }
.cs-real p { color: var(--on-dark); font-size: 0.92rem; }
.cs-real strong { color: var(--head); }

/* ----- the exam screen ----- */
.cbt-bar { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: center; padding: 12px 18px; border-radius: 14px; background: var(--blue-dark); color: #fff; }
.cbt-who { display: grid; min-width: 0; }
.cbt-who strong { color: #fff; overflow-wrap: anywhere; }
.cbt-who span { font-size: 0.78rem; color: #c7d2fe; }
.cbt-title { text-align: center; font-weight: 700; color: #fff; overflow-wrap: anywhere; }
.cbt-right { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.cbt-timer { font-family: var(--font-mono), monospace; font-weight: 700; font-size: 1.05rem; padding: 6px 14px; border-radius: 99px; background: #fff; color: var(--blue-dark); font-variant-numeric: tabular-nums; }
.cbt-timer.low { background: var(--red); color: #fff; }
.cbt-submit { font: inherit; font-weight: 700; padding: 8px 16px; border-radius: 10px; border: 0; background: #fff; color: var(--blue-dark); cursor: pointer; }
.cbt-submit:disabled { opacity: 0.5; cursor: default; }
.cbt-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.cbt-tab { font: inherit; font-weight: 700; padding: 9px 16px; border-radius: 10px; cursor: pointer; border: 1.5px solid var(--surface-line); background: transparent; color: var(--on-dark); }
.cbt-tab small { margin-left: 6px; font-weight: 500; opacity: 0.75; }
.cbt-tab.on { background: var(--blue); border-color: var(--blue); color: #fff; }
.cbt-grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
.cbt-q { gap: 14px; padding: 20px; }
.cbt-qhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cbt-qno { font-weight: 700; color: var(--blue-dark); }
.cbt-flag { font: inherit; font-size: 0.85rem; font-weight: 600; padding: 6px 12px; border-radius: 99px; border: 1.5px solid var(--line); background: #fff; color: var(--muted); cursor: pointer; }
.cbt-flag.on { border-color: #d97706; background: #fffbeb; color: #92400e; }
.cbt-q .qtext { margin: 0; font-size: 1.15rem; }
.cbt-opts { display: grid; gap: 10px; }
.cbt-opt { display: flex; gap: 12px; align-items: flex-start; text-align: left; font: inherit; width: 100%; padding: 14px; border-radius: 12px; border: 2px solid var(--line); background: #fff; color: var(--ink); cursor: pointer; }
.cbt-opt * { color: inherit; }
.cbt-opt:hover { border-color: #a5b4fc; }
.cbt-opt .l { display: grid; place-items: center; flex: none; width: 2em; height: 2em; border-radius: 50%; border: 2px solid var(--line); font-weight: 700; font-size: 0.9rem; }
.cbt-opt.picked { border-color: var(--blue); background: var(--tint); }
.cbt-opt.picked .l { background: var(--blue); border-color: var(--blue); color: #fff; }
.cbt-opt.right { border-color: var(--green); background: #ecfdf5; cursor: default; }
.cbt-opt.right .l { background: var(--green); border-color: var(--green); color: #fff; }
.cbt-opt.wrong { border-color: var(--red); background: #fef2f2; cursor: default; }
.cbt-opt.wrong .l { background: var(--red); border-color: var(--red); color: #fff; }
.cbt-opt.lock { cursor: default; }
.cbt-nav { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cbt-pal { gap: 12px; position: sticky; top: 16px; }
.cbt-pal h2 { margin: 0; font-size: 0.8rem; color: var(--muted); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.cbt-nums { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.cbt-n { position: relative; height: 40px; border: 1.5px solid var(--line); border-radius: 10px; background: #fff; color: var(--ink); font: inherit; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; }
.cbt-n.ans { background: var(--blue); border-color: var(--blue); color: #fff; }
.cbt-n.ok { background: var(--green); border-color: var(--green); color: #fff; }
.cbt-n.no { background: var(--red); border-color: var(--red); color: #fff; }
.cbt-n.cur { box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.35); border-color: var(--blue-dark); }
.cbt-n.flag::after { content: ''; position: absolute; top: 3px; right: 3px; width: 9px; height: 9px; border-radius: 50%; background: #f59e0b; border: 1.5px solid #fff; }
.cbt-n:disabled { opacity: 0.45; cursor: not-allowed; }
.cbt-key { display: flex; flex-wrap: wrap; gap: 10px 14px; font-size: 0.78rem; color: var(--muted); }
.cbt-key i { display: inline-block; width: 12px; height: 12px; margin-right: 5px; border-radius: 4px; border: 1.5px solid var(--line); vertical-align: -1px; }
.cbt-key .a { background: var(--blue); border-color: var(--blue); }
.cbt-key .f { background: #f59e0b; border-color: #f59e0b; border-radius: 50%; }
.cbt-stat { font-size: 0.9rem; font-weight: 600; color: var(--ink); }

/* ----- result ----- */
.pr-sum { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.pr-sum li { display: flex; justify-content: space-between; gap: 12px; padding: 12px 14px; border-radius: 12px; background: var(--card); color: var(--ink); border: 1px solid var(--line); }
.pr-sum b { font-variant-numeric: tabular-nums; }
.pr-res { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }

@media (max-width: 900px) {
  .cs { grid-template-columns: minmax(0, 1fr); }
  .cs-side, .cbt-pal { position: static; }
  .cbt-grid { grid-template-columns: minmax(0, 1fr); }
  .cbt-bar { grid-template-columns: 1fr auto; }
  .cbt-title { grid-column: 1 / -1; grid-row: 2; text-align: left; }
  .pr-res { grid-template-columns: minmax(0, 1fr); }
}
`;

async function post(body) {
  const res = await fetch('/api/practice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

export default function PracticeRunner({ subjects, start, userName, track }) {
  const jamb = track === 'jamb';
  const english = subjects.find(isEnglish);
  const startKeys = String(start || '').split(',').map((k) => k.trim()).filter((k) => subjects.some((s) => s.key === k));
  const first = [...new Set([...(jamb && english ? [english.key] : []), ...startKeys])].slice(0, MAX_SUBJECTS);
  const initial = first.length ? first : subjects[0] ? [subjects[0].key] : [];

  const defCount = (key) => (jamb ? (english && key === english.key ? 60 : 40) : 20);
  const [step, setStep] = useState('setup'); // setup | quiz | result
  const [picked, setPicked] = useState(initial);
  const [find, setFind] = useState('');
  const [mode, setMode] = useState('study'); // study: answer after each question. exam: answers at the end.
  const [counts, setCounts] = useState(() => Object.fromEntries(initial.map((k) => [k, String(defCount(k))])));
  const [timeSel, setTimeSel] = useState('none');
  const [customTime, setCustomTime] = useState('');
  const [run, setRun] = useState(null); // { token, subjects, questions, key, opts }
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState({});
  const [flags, setFlags] = useState({});
  const [result, setResult] = useState(null);
  const [left, setLeft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const keyRef = useRef(null);
  const sending = useRef(false);
  const deadline = useRef(0);
  const answersRef = useRef({});
  const submitRef = useRef(() => {});
  const runRef = useRef(null);
  const modeRef = useRef('study');
  answersRef.current = answers;
  runRef.current = run;
  modeRef.current = mode;
  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e) => keyRef.current && keyRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  keyRef.current = null;

  const top = () => window.scrollTo({ top: 0 });
  const nameOf = (key) => subjects.find((s) => s.key === key)?.name || key;
  const locked = (key) => jamb && english && key === english.key;
  const atMax = picked.length >= MAX_SUBJECTS;
  const toggle = (key) => {
    if (locked(key)) return;
    setError('');
    if (picked.includes(key)) {
      setPicked(picked.filter((k) => k !== key));
    } else if (!atMax) {
      setPicked([...picked, key]);
      setCounts((c) => (c[key] ? c : { ...c, [key]: String(defCount(key)) }));
    }
  };
  const fillAll = (n) => setCounts((c) => ({ ...c, ...Object.fromEntries(picked.map((k) => [k, String(n)])) }));
  const numOf = (k) => Math.round(Number(counts[k]));
  const totalAsk = picked.reduce((n, k) => n + (numOf(k) > 0 ? numOf(k) : 0), 0);
  const shown = find.trim() ? subjects.filter((s) => s.name.toLowerCase().includes(find.trim().toLowerCase()) || picked.includes(s.key)) : subjects;

  // The real JAMB sitting: English 60 and three subjects of 40, exam mode, 2 hours.
  const realJamb = () => {
    setMode('exam');
    setTimeSel('real');
    setCounts((c) => ({ ...c, ...Object.fromEntries(picked.map((k) => [k, String(english && k === english.key ? 60 : 40)])) }));
  };

  async function begin() {
    setError('');
    if (!picked.length) return setError('Pick at least one subject.');
    for (const k of picked) {
      if (!(numOf(k) >= 1 && numOf(k) <= MAX)) return setError(`Type a number from 1 to ${MAX} for ${nameOf(k)}.`);
    }
    if (totalAsk > MAX_TOTAL) return setError(`That is ${totalAsk} questions. The most in one go is ${MAX_TOTAL}, so choose fewer.`);
    if (mode === 'exam' && timeSel === 'custom') {
      const m = Math.round(Number(customTime));
      if (!(m >= 1 && m <= 300)) return setError('Type a time between 1 and 300 minutes.');
    }
    setBusy(true);
    try {
      const r = await post({ action: 'start', subjects: picked, counts: Object.fromEntries(picked.map((k) => [k, numOf(k)])), mode });
      const opts = Object.fromEntries(r.questions.map((q) => [q.i, shuffle(q.o.map((_, k) => k))]));
      setRun({ ...r, opts });
      setQi(0);
      setAnswers({});
      setChecked({});
      setFlags({});
      setResult(null);
      sending.current = false;
      const asked = r.questions.length;
      let mins = 0;
      if (mode === 'exam') {
        if (timeSel === 'real') mins = Math.max(1, Math.round((JAMB_MINUTES * asked) / 180));
        else if (timeSel === 'perq') mins = Math.max(1, asked);
        else if (timeSel === 'perq30') mins = Math.max(1, Math.ceil(asked / 2));
        else if (timeSel === 'custom') mins = Math.round(Number(customTime));
      }
      if (mins > 0) {
        deadline.current = Date.now() + mins * 60000;
        setLeft(mins * 60);
      } else {
        deadline.current = 0;
        setLeft(null);
      }
      setStep('quiz');
      top();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function pick(n, choice) {
    if (sending.current || !run) return;
    if (mode === 'exam') {
      setAnswers((a) => ({ ...a, [n]: choice }));
      return;
    }
    if (checked[n]) return;
    const k = run.key?.[n];
    if (!k) return;
    setAnswers((a) => ({ ...a, [n]: choice }));
    setChecked((x) => ({ ...x, [n]: { correct: choice === k.a, answer: k.a, why: k.why } }));
  }

  // Study mode shows the score at once and saves in the background. Exam mode waits for the server,
  // because the corrections are only revealed after hand-in.
  async function submit() {
    const r = runRef.current;
    if (sending.current || !r) return;
    sending.current = true;
    setError('');
    const have = answersRef.current;
    const sent = Object.fromEntries(r.questions.map((q) => [q.i, Number.isInteger(have[q.i]) ? have[q.i] : null]));
    if (modeRef.current === 'study' && r.key) {
      const review = r.questions.map((q) => ({ i: q.i, correct: r.key[q.i].a, chosen: sent[q.i], why: r.key[q.i].why }));
      const score = review.filter((x) => x.chosen === x.correct).length;
      const bySubject = r.subjects.map((s, si) => {
        const mine = r.questions.filter((q) => q.g === si);
        return { key: s.key, name: s.name, total: mine.length, score: mine.filter((q) => review[q.i].chosen === review[q.i].correct).length };
      });
      setResult({ score, total: review.length, review, bySubject, subject: r.subjects.map((s) => s.name).join(', '), name: userName });
      setStep('result');
      top();
      post({ action: 'submit', token: r.token, answers: sent }).catch(() => setError('Your score could not be saved. Check your connection.'));
      return;
    }
    setBusy(true);
    try {
      const res = await post({ action: 'submit', token: r.token, answers: sent });
      setResult(res);
      setStep('result');
      top();
    } catch (e) {
      sending.current = false;
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function handIn() {
    const r = runRef.current;
    if (!r) return;
    const open = r.questions.filter((q) => !Number.isInteger(answersRef.current[q.i])).length;
    const msg = open ? `You have ${open} unanswered question${open === 1 ? '' : 's'}. Submit now?` : 'Submit your practice now?';
    if (window.confirm(msg)) submit();
  }

  useEffect(() => {
    if (step !== 'quiz' || !deadline.current) return undefined;
    const tick = () => {
      const s = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) submitRef.current();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [step]);

  const boardKey = (run?.subjects?.[0]?.key) || picked[0] || '';
  const board = `/leaderboard?b=${encodeURIComponent(`p:${boardKey}`)}`;

  // ---------------- setup ----------------
  if (step === 'setup') {
    if (!subjects.length) return <p className="muted">No questions are ready for your exam yet. Check back soon.</p>;
    const exam = mode === 'exam';
    const timeLine = !exam || timeSel === 'none' ? '' : timeSel === 'real' ? `${Math.max(1, Math.round((JAMB_MINUTES * totalAsk) / 180))} min`
      : timeSel === 'perq' ? `${totalAsk} min` : timeSel === 'perq30' ? `${Math.ceil(totalAsk / 2)} min` : customTime ? `${customTime} min` : '';
    const timerOptions = jamb
      ? [['none', 'No timer'], ['real', `Real JAMB time (${JAMB_MINUTES} min for 180 questions)`], ['perq', '1 minute per question'], ['custom', 'Choose my own']]
      : [['none', 'No timer'], ['perq', '1 minute per question'], ['perq30', '30 seconds per question'], ['custom', 'Choose my own']];
    return (
      <div className="cbt">
        <style>{CSS}</style>
        <div className="cs">
          <div className="stack">
            <div className="row between">
              <p className="cs-h" style={{ margin: 0 }}>{jamb ? 'Choose your subjects' : 'Choose your courses'}</p>
              <span className="chip">{picked.length} of {MAX_SUBJECTS} picked</span>
            </div>
            {jamb && english && <p className="muted small" style={{ marginTop: -6 }}>English is compulsory in JAMB, so it is always included. Pick up to 3 more.</p>}
            {!jamb && <p className="muted small" style={{ marginTop: -6 }}>Pick up to {MAX_SUBJECTS} courses to practise together.</p>}
            {jamb && (
              <div className="cs-real">
                <p><strong>Real JAMB exam.</strong> English 60 questions, 40 for each other subject, exam mode, {JAMB_MINUTES} minutes.</p>
                <button type="button" className="btn sm" onClick={realJamb}>Use real exam settings</button>
              </div>
            )}
            {subjects.length > 8 && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search" aria-label="Search" />}
            <div className="cs-tiles" role="group" aria-label={jamb ? 'Subjects' : 'Courses'}>
              {shown.map((s) => {
                const on = picked.includes(s.key);
                const off = !on && atMax;
                return (
                  <button key={s.key} type="button" role="checkbox" aria-checked={on} disabled={locked(s.key)} className={`cs-tile ${on ? 'on' : ''} ${off ? 'off' : ''}`} onClick={() => !off && toggle(s.key)}>
                    <strong><Rich text={s.name} /></strong>
                    <span>{locked(s.key) ? 'Compulsory' : `${s.count} question${s.count === 1 ? '' : 's'}`}</span>
                  </button>
                );
              })}
              {!shown.length && <p className="muted small">Nothing matches that search.</p>}
            </div>
            {atMax && <p className="sbar-note">You have picked {MAX_SUBJECTS}. Untick one to choose another.</p>}
          </div>

          <aside className="card cs-side">
            <h2>Mode</h2>
            <div className="cs-seg" role="radiogroup" aria-label="Mode">
              <button type="button" role="radio" aria-checked={!exam} className={!exam ? 'on' : ''} onClick={() => setMode('study')}>Study</button>
              <button type="button" role="radio" aria-checked={exam} className={exam ? 'on' : ''} onClick={() => setMode('exam')}>Exam</button>
            </div>
            <p className="hint">{exam ? 'Answer everything first. Corrections come at the end.' : 'See the right answer and why after each question.'}</p>

            <h2>Questions {picked.length > 1 ? 'per subject' : ''}</h2>
            <div className="cs-chips">
              {(jamb ? [10, 20, 40, 60] : [10, 20, 30, 50]).map((n) => (
                <button key={n} type="button" className={`cs-chip ${picked.every((k) => numOf(k) === n) ? 'on' : ''}`} onClick={() => fillAll(n)}>{n}{picked.length > 1 ? ' each' : ''}</button>
              ))}
            </div>
            {picked.map((k) => (
              <label key={k} className="cs-count">
                <span><Rich text={nameOf(k)} /></span>
                <input type="number" inputMode="numeric" min="1" max={MAX} value={counts[k] ?? ''} onChange={(e) => setCounts((c) => ({ ...c, [k]: e.target.value }))} aria-label={`Questions for ${nameOf(k)}`} />
              </label>
            ))}

            {exam && (
              <>
                <h2>Timer</h2>
                {timerOptions.map(([v, label]) => (
                  <label key={v} className={`cs-radio ${timeSel === v ? 'on' : ''}`}>
                    <input type="radio" name="timer" checked={timeSel === v} onChange={() => setTimeSel(v)} />
                    {label}
                  </label>
                ))}
                {timeSel === 'custom' && (
                  <label>Minutes for the whole practice
                    <input type="number" inputMode="numeric" min="1" max="300" value={customTime} onChange={(e) => setCustomTime(e.target.value)} style={{ maxWidth: 160 }} />
                  </label>
                )}
                {timeSel !== 'none' && <p className="hint">When time is up, your practice is handed in with what you have answered.</p>}
              </>
            )}

            <div className="cs-sum">{picked.length} {picked.length === 1 ? (jamb ? 'subject' : 'course') : (jamb ? 'subjects' : 'courses')}, {totalAsk} questions{timeLine ? `, ${timeLine}` : ''}</div>
            {error && <p className="error">{error}</p>}
            <button type="button" className="btn" disabled={busy || !picked.length} onClick={begin}>{busy ? 'Getting your questions...' : 'Start practice'}</button>
            <p className="hint">Every practice counts on the leaderboard, whatever the number of questions.</p>
          </aside>
        </div>
      </div>
    );
  }

  const byI = run ? Object.fromEntries(run.questions.map((q) => [q.i, q])) : {};

  // ---------------- result ----------------
  if (step === 'result' && result) {
    const pct = Math.round((result.score / result.total) * 100);
    const many = result.bySubject?.length > 1;
    const jambScore = many && jamb ? result.bySubject.reduce((n, s) => n + (s.total ? Math.round((s.score / s.total) * 100) : 0), 0) : null;
    const wrong = result.review.filter((r) => r.chosen !== r.correct);
    const text = `I scored ${result.score}/${result.total} (${pct}%) in ${result.subject} practice on Instrict Quizmate. Can you beat me? Try it: ${typeof window !== 'undefined' ? window.location.origin : ''}`;
    const shareImage = async () => {
      setSharing(true);
      try {
        const p = new URLSearchParams({ u: result.name || 'student', s: result.score, t: result.total, q: `${result.subject} practice`, d: '' });
        const res = await fetch(`/api/card?${p}`);
        const blob = await res.blob();
        const file = new File([blob], 'my-score.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text }); return; } catch (err) { if (err.name === 'AbortError') return; }
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'my-score.png';
        a.click();
      } finally {
        setSharing(false);
      }
    };
    return (
      <div className="cbt">
        <style>{CSS}</style>
        <div className="pr-res">
          <div className="stack">
            <div className="score" style={{ justifyItems: 'start', padding: '8px 0' }}>
              <span className="big">{result.score}/{result.total}</span>
              <span className="muted">{pct}%{!jamb ? `, grade ${grade(pct)}` : ''}{result.name ? `, ${result.name}` : ''}</span>
              {jambScore !== null && <span className="muted">JAMB-style score: {jambScore} out of {result.bySubject.length * 100}</span>}
            </div>
            {many && (
              <ul className="pr-sum">
                {result.bySubject.map((s) => (
                  <li key={s.key}><span><Rich text={s.name} /></span><b>{s.score}/{s.total} ({s.total ? Math.round((s.score / s.total) * 100) : 0}%)</b></li>
                ))}
              </ul>
            )}
            <div className="row">
              <button type="button" className="btn" onClick={() => { setStep('setup'); top(); }}>Practise again</button>
              <Link href={board} className="btn ghost">Leaderboard</Link>
              <Link href="/history" className="btn ghost">History</Link>
            </div>
            <div className="row">
              <button type="button" className="btn ghost" disabled={sharing} onClick={shareImage}>{sharing ? 'Making your card...' : 'Share my score'}</button>
              <a className="btn wa ghost" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Challenge friends on WhatsApp</a>
            </div>
            {error && <p className="error">{error}</p>}
          </div>

          <div className="stack">
            {wrong.length > 0 ? <h2 style={{ margin: 0 }}>What to review ({wrong.length})</h2> : <h2 style={{ margin: 0 }}>Perfect score. Nothing to review.</h2>}
            {wrong.map((r) => {
              const q = byI[r.i];
              return (
                <div key={r.i} className="card review bad stack tight">
                  {many && <p className="small muted"><Rich text={run.subjects[q.g]?.name || ''} /></p>}
                  <p className="qtext"><Rich text={q.q} /></p>
                  <p>Correct answer: <strong><Rich text={q.o[r.correct]} /></strong></p>
                  {r.chosen !== null ? <p className="muted">You picked: <Rich text={q.o[r.chosen]} /></p> : <p className="muted">Not answered.</p>}
                  {r.why ? <p className="small">Why: <Rich text={r.why} /></p> : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- the exam screen ----------------
  if (!run) return null;
  const asked = run.questions.length;
  const q = run.questions[qi];
  const n = q.i;
  const done = checked[n];
  const exam = mode === 'exam';
  const last = qi === asked - 1;
  const many = run.subjects.length > 1;
  const sub = run.subjects[q.g];
  const firstOf = (si) => run.questions.findIndex((x) => x.g === si);
  const localNo = qi - firstOf(q.g) + 1;
  const mine = run.questions.filter((x) => x.g === q.g);
  const answeredIn = (si) => run.questions.filter((x) => x.g === si && Number.isInteger(answers[x.i])).length;
  const answeredAll = run.questions.filter((x) => Number.isInteger(answers[x.i])).length;
  const flagged = run.questions.filter((x) => flags[x.i]).length;
  const canNext = exam || Boolean(done);

  const go = (d) => { setError(''); setQi((i) => Math.min(asked - 1, Math.max(0, i + d))); };
  const next = () => (last ? handIn() : go(1));
  keyRef.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    const k = String(e.key).toLowerCase();
    const pos = k.length === 1 ? 'abcde'.indexOf(k) : -1;
    if (pos >= 0 && pos < run.opts[n].length) pick(n, run.opts[n][pos]);
    else if ((k === 'n' || k === 'enter' || k === 'arrowright') && canNext && !busy) next();
    else if ((k === 'p' || k === 'arrowleft') && qi > 0) go(-1);
  };

  return (
    <div className="cbt">
      <style>{CSS}</style>
      <header className="cbt-bar">
        <div className="cbt-who"><strong>{userName || 'Candidate'}</strong><span>{jamb ? 'JAMB' : 'University'} practice, {exam ? 'exam' : 'study'} mode</span></div>
        <div className="cbt-title"><Rich text={sub.name} /></div>
        <div className="cbt-right">
          {left !== null && <span className={`cbt-timer ${left <= 300 ? 'low' : ''}`} role="timer">{clock(left)}</span>}
          <button type="button" className="cbt-submit" disabled={busy} onClick={handIn}>Submit</button>
        </div>
      </header>

      {many && (
        <div className="cbt-tabs" role="tablist" aria-label="Subjects">
          {run.subjects.map((s, si) => (
            <button key={s.key} type="button" role="tab" aria-selected={si === q.g} className={`cbt-tab ${si === q.g ? 'on' : ''}`} onClick={() => setQi(firstOf(si))}>
              {s.name}<small>{answeredIn(si)}/{s.count}</small>
            </button>
          ))}
        </div>
      )}

      <div className="cbt-grid">
        <section className="card cbt-q">
          <div className="cbt-qhead">
            <span className="cbt-qno">Question {localNo} of {sub.count}</span>
            <button type="button" className={`cbt-flag ${flags[n] ? 'on' : ''}`} aria-pressed={Boolean(flags[n])} onClick={() => setFlags((f) => ({ ...f, [n]: !f[n] }))}>{flags[n] ? 'Marked for review' : 'Mark for review'}</button>
          </div>
          <h2 className="qtext"><Rich text={q.q} /></h2>
          {q.img && <img className="qimg" src={q.img} alt="" />}
          <div className="cbt-opts">
            {run.opts[n].map((orig, pos) => {
              const isRight = !exam && done && done.answer === orig;
              const isWrong = !exam && done && answers[n] === orig && !done.correct;
              const isPicked = exam && answers[n] === orig;
              return (
                <button
                  key={orig}
                  type="button"
                  className={`cbt-opt ${isPicked ? 'picked' : ''} ${isRight ? 'right' : ''} ${isWrong ? 'wrong' : ''} ${!exam && done ? 'lock' : ''}`}
                  onClick={() => pick(n, orig)}
                  aria-pressed={isPicked || undefined}
                >
                  <span className="l">{LETTERS[pos]}</span>
                  <span><Rich text={q.o[orig]} /></span>
                </button>
              );
            })}
          </div>
          {!exam && done && (
            <div className={`card review ${done.correct ? 'ok' : 'bad'} stack tight`}>
              <strong>{done.correct ? 'Correct' : 'Not quite'}</strong>
              <p className="small">The right answer is <strong><Rich text={q.o[done.answer]} /></strong>.</p>
              {done.why ? <p className="small"><Rich text={done.why} /></p> : null}
            </div>
          )}
          {error && <p className="error">{error}</p>}
          <div className="cbt-nav">
            <button type="button" className="btn ghost" disabled={qi === 0} onClick={() => go(-1)}>Previous</button>
            <button type="button" className="btn" disabled={!canNext || busy} onClick={next}>{busy ? 'Please wait...' : last ? 'Submit' : 'Next'}</button>
          </div>
        </section>

        <aside className="card cbt-pal">
          <h2>{many ? sub.name : 'Questions'}</h2>
          <div className="cbt-nums" role="group" aria-label="Question numbers">
            {mine.map((x, k) => {
              const c = checked[x.i];
              const has = Number.isInteger(answers[x.i]);
              const state = exam ? (has ? 'ans' : '') : c ? (c.correct ? 'ok' : 'no') : '';
              const idx = run.questions.indexOf(x);
              const reach = exam || Boolean(c) || idx === qi;
              return (
                <button
                  key={x.i}
                  type="button"
                  disabled={!reach}
                  className={`cbt-n ${state} ${flags[x.i] ? 'flag' : ''} ${idx === qi ? 'cur' : ''}`}
                  onClick={() => setQi(idx)}
                  aria-label={`Question ${k + 1}${has ? ', answered' : ''}${flags[x.i] ? ', marked for review' : ''}`}
                  aria-current={idx === qi ? 'step' : undefined}
                >{k + 1}</button>
              );
            })}
          </div>
          <div className="cbt-key">
            <span><i className={exam ? 'a' : ''} style={!exam ? { background: 'var(--green)', borderColor: 'var(--green)' } : undefined} />{exam ? 'Answered' : 'Right'}</span>
            {!exam && <span><i style={{ background: 'var(--red)', borderColor: 'var(--red)' }} />Wrong</span>}
            <span><i className="f" />Marked</span>
            <span><i />To do</span>
          </div>
          <p className="cbt-stat">Answered {answeredAll} of {asked}{flagged ? `, ${flagged} marked` : ''}</p>
          <button type="button" className="btn" disabled={busy} onClick={handIn}>Submit practice</button>
        </aside>
      </div>
    </div>
  );
}