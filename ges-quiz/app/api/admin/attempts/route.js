import { NextResponse } from 'next/server';
import { db } from '../../../../lib/supabase';
import { isAdmin } from '../../../../lib/admin';
import { normTrack, TRACKS } from '../../../../lib/member';

const DAY = 86400000;
const PAGE = 1000;
const MAX_PAGES = 10; // up to 10,000 recent records per source, so the page stays fast as the app grows

// Reads one table in pages, newest first, from a start date.
async function pull(table, columns, since) {
  const rows = [];
  let truncated = false;
  for (let p = 0; p < MAX_PAGES; p++) {
    let q = db().from(table).select(columns).order('created_at', { ascending: false }).range(p * PAGE, p * PAGE + PAGE - 1);
    if (since) q = q.gte('created_at', since);
    const { data, error } = await q;
    if (error) return { rows, truncated, error: error.message };
    rows.push(...(data || []));
    if ((data || []).length < PAGE) break;
    if (p === MAX_PAGES - 1) truncated = true;
  }
  return { rows, truncated };
}

const examLabel = (k) => (k === 'private' ? 'Private sets' : TRACKS[k] || 'University');

// Every quiz taken on the site, of any kind: public and private quizzes, custom practice and study lesson quizzes.
export async function GET(req) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  const asked = parseInt(new URL(req.url).searchParams.get('days') || '7', 10);
  const days = [1, 7, 30, 0].includes(asked) ? asked : 7; // 0 means all time
  const since = days ? new Date(Date.now() - days * DAY).toISOString() : null;

  const [subs, prac, quizzesRes, treeRes] = await Promise.all([
    pull('submissions', 'quiz_id, name, score, total, created_at', since),
    pull('practice_attempts', 'clerk_id, track, subject, subject_name, mode, total, correct, created_at', since),
    db().from('quizzes').select('id, title, course, listed, track').limit(5000),
    db().from('study_subjects').select('id, exam, name, study_topics(study_subtopics(id))'),
  ]);
  if (subs.error) return NextResponse.json({ error: subs.error }, { status: 500 });

  const quiz = new Map((quizzesRes.data || []).map((q) => [q.id, q]));
  const lesson = new Map();
  for (const s of treeRes.data || []) {
    for (const t of s.study_topics || []) for (const x of t.study_subtopics || []) lesson.set(x.id, { subject: s.name, exam: normTrack(s.exam) });
  }

  // Study lesson quizzes: the progress table keeps one row per student per lesson with an attempt count.
  const studyRows = [];
  let studyTrunc = false;
  for (let p = 0; p < MAX_PAGES; p++) {
    let q = db().from('study_progress').select('clerk_id, subtopic_id, attempts, best_score, total, updated_at')
      .gt('attempts', 0).order('updated_at', { ascending: false }).range(p * PAGE, p * PAGE + PAGE - 1);
    if (since) q = q.gte('updated_at', since);
    const { data } = await q;
    studyRows.push(...(data || []));
    if ((data || []).length < PAGE) break;
    if (p === MAX_PAGES - 1) studyTrunc = true;
  }

  // One list of everything, each with a type, an exam, a subject and a score.
  const all = [];
  for (const r of subs.rows) {
    const q = quiz.get(r.quiz_id);
    const exam = q?.listed === false ? 'private' : normTrack(q?.track);
    all.push({ type: 'quiz', exam, subject: (q?.course || q?.title || 'Quiz').trim(), who: r.name || '', id: null, score: r.score, total: r.total, n: 1, at: r.created_at });
  }
  for (const r of prac.rows) {
    all.push({ type: 'practice', exam: normTrack(r.track), subject: r.subject_name || r.subject, who: '', id: r.clerk_id, score: r.correct, total: r.total, n: 1, at: r.created_at });
  }
  for (const r of studyRows) {
    const l = lesson.get(r.subtopic_id);
    if (!l) continue;
    all.push({ type: 'study', exam: l.exam, subject: l.subject, who: '', id: r.clerk_id, score: r.best_score ?? null, total: r.total ?? null, n: r.attempts || 1, at: r.updated_at });
  }

  const tally = (list, keyOf, init) => {
    const m = new Map();
    for (const a of list) {
      const k = keyOf(a);
      if (!m.has(k)) m.set(k, { ...init(a), count: 0, pts: 0, den: 0 });
      const e = m.get(k);
      e.count += a.n;
      if (a.total) { e.pts += a.score || 0; e.den += a.total; }
    }
    return [...m.values()].map((e) => ({ ...e, avg: e.den ? Math.round((e.pts / e.den) * 100) : null })).sort((a, b) => b.count - a.count);
  };

  const byType = tally(all, (a) => a.type, (a) => ({ key: a.type, label: { quiz: 'Quizzes', practice: 'Custom practice', study: 'Study quizzes' }[a.type] }));
  const byExam = tally(all, (a) => a.exam, (a) => ({ key: a.exam, label: examLabel(a.exam) }));
  const bySubject = tally(all, (a) => `${a.exam}|${a.subject.toLowerCase()}`, (a) => ({ exam: a.exam, examLabel: examLabel(a.exam), subject: a.subject })).slice(0, 60);
  const total = all.reduce((n, a) => n + a.n, 0);

  // Newest 30 with names.
  const recent = all.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 30);
  const ids = [...new Set(recent.map((r) => r.id).filter(Boolean))];
  const names = new Map();
  if (ids.length) {
    const { data } = await db().from('members').select('clerk_id, display_name, email').in('clerk_id', ids);
    for (const m of data || []) names.set(m.clerk_id, m.display_name || m.email || '');
  }

  return NextResponse.json({
    days, total, byType, byExam, bySubject,
    truncated: subs.truncated || prac.truncated || studyTrunc,
    recent: recent.map((r) => ({
      type: r.type, exam: examLabel(r.exam), subject: r.subject, who: r.who || names.get(r.id) || 'Student',
      score: r.score, total: r.total, at: r.at,
    })),
  });
}