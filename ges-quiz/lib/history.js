import { db } from './supabase';

const LIMIT = 100; // per source: the newest 100 of each kind

// Everything a student has done: quizzes taken, custom practice, study lesson quizzes. Newest first.
export async function getHistory(userId) {
  const supabase = db();
  const [{ data: links }, { data: prac }, { data: study }] = await Promise.all([
    supabase.from('client_links').select('client_id').eq('clerk_id', userId).limit(50),
    supabase.from('practice_attempts').select('subject_name, mode, total, correct, created_at').eq('clerk_id', userId).order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('study_progress').select('subtopic_id, attempts, best_score, total, updated_at').eq('clerk_id', userId).gt('attempts', 0).order('updated_at', { ascending: false }).limit(LIMIT),
  ]);

  const ids = (links || []).map((l) => l.client_id);
  let subs = [];
  if (ids.length) {
    const { data } = await supabase.from('submissions').select('quiz_id, score, total, created_at').in('client_id', ids).order('created_at', { ascending: false }).limit(LIMIT);
    subs = data || [];
  }
  const quizIds = [...new Set(subs.map((s) => s.quiz_id))];
  const quizzes = new Map();
  if (quizIds.length) {
    const { data } = await supabase.from('quizzes').select('id, title, course, slug').in('id', quizIds);
    for (const q of data || []) quizzes.set(q.id, q);
  }

  const lesson = new Map();
  if ((study || []).length) {
    const { data: tree } = await supabase.from('study_subjects').select('name, study_topics(study_subtopics(id, title))');
    for (const s of tree || []) for (const t of s.study_topics || []) for (const x of t.study_subtopics || []) lesson.set(x.id, { title: x.title, subject: s.name });
  }

  const items = [];
  for (const r of subs) {
    const q = quizzes.get(r.quiz_id);
    items.push({ type: 'quiz', title: q?.title || 'Quiz', sub: q?.course || '', score: r.score, total: r.total, at: r.created_at, href: q?.slug ? `/quiz/${q.slug}` : '' });
  }
  for (const r of prac || []) {
    items.push({ type: 'practice', title: r.subject_name, sub: r.mode === 'exam' ? 'Exam mode' : 'Study mode', score: r.correct, total: r.total, at: r.created_at, href: '/practice/custom' });
  }
  for (const r of study || []) {
    const l = lesson.get(r.subtopic_id);
    if (!l) continue;
    items.push({ type: 'study', title: l.title, sub: `${l.subject}, ${r.attempts} ${r.attempts === 1 ? 'try' : 'tries'}, best score`, score: r.best_score, total: r.total, at: r.updated_at, href: '' });
  }
  items.sort((a, b) => (a.at < b.at ? 1 : -1));
  return items;
}