import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../../lib/supabase';
import { sameOrigin } from '../../../lib/guard';
import { getMember } from '../../../lib/member';
import { getAccess } from '../../../lib/access';
import { loadQuestions, makeToken, pickQuestions, readToken, MAX_QUESTIONS, MAX_SUBJECTS, MAX_TOTAL } from '../../../lib/practice';

const bad = (msg, status = 400) => NextResponse.json({ error: msg }, { status });

// Custom practice for a signed-in student, with up to 4 subjects at once.
//   start  : pick random questions for each subject and hand back a signed token
//   submit : mark the answers on the server and save one score per subject for the leaderboards
export async function POST(req) {
  const { userId } = await auth();
  if (!userId) return bad('Please sign in again.', 401);
  if (!sameOrigin(req)) return bad('Request refused.', 403);
  let body;
  try { body = await req.json(); } catch { return bad('Bad request'); }

  if (body.action === 'start') {
    const member = await getMember(userId);
    if (!member) return bad('Finish setting up your account first.', 403);
    const acc = await getAccess(userId);
    if (!acc.allowed) return bad('Your free trial has ended. Pick a plan to keep practising.', 402);
    const mode = body.mode === 'exam' ? 'exam' : 'study';
    const keys = [...new Set((Array.isArray(body.subjects) ? body.subjects : [body.subject]).map((k) => String(k || '').slice(0, 120)).filter(Boolean))];
    if (!keys.length || keys.length > MAX_SUBJECTS) return bad(`Pick between 1 and ${MAX_SUBJECTS} subjects.`);

    // How many questions per subject: a number for each subject (counts), or one number for all of them (count).
    const each = body.counts && typeof body.counts === 'object' ? body.counts : null;
    const want = keys.map((k) => Math.round(Number(each ? each[k] : body.count)));
    if (want.some((n) => !Number.isFinite(n) || n < 1 || n > MAX_QUESTIONS)) return bad(`Choose between 1 and ${MAX_QUESTIONS} questions for each subject.`);
    const total = want.reduce((n, x) => n + x, 0);
    if (total > MAX_TOTAL) return bad(`That is ${total} questions. The most in one go is ${MAX_TOTAL}, so choose fewer.`);

    const picks = await Promise.all(keys.map((k, i) => pickQuestions(member.track, member.school, k, want[i])));
    if (picks.some((p) => !p || !p.questions.length)) return bad('One of those subjects has no questions yet.', 404);

    // Questions stay grouped by subject, in the order the student chose them, like the real exam.
    const qs = [];
    const g = [];
    picks.forEach((p, si) => p.questions.forEach((q) => { qs.push(q); g.push(si); }));
    const subjects = picks.map((p, si) => ({ key: p.subject.key, name: p.subject.name, count: g.filter((x) => x === si).length }));

    const token = makeToken({
      u: userId, t: member.track, m: mode, s: subjects.map((x) => ({ k: x.key, n: x.name })),
      r: qs.map((q) => q.ref), a: qs.map((q) => q.a), g,
    });
    return NextResponse.json({
      token,
      subjects,
      questions: qs.map((q, i) => ({ i, g: g[i], q: q.q, o: q.o, img: q.img })),
      // Study mode shows each answer at once, so it gets the key now. Exam mode only gets it after hand-in.
      key: mode === 'study' ? qs.map((q) => ({ a: q.a, why: q.why })) : undefined,
    });
  }

  if (body.action === 'submit') {
    const tok = readToken(body.token, userId);
    if (!tok) return bad('This practice has expired. Start a new one.', 400);
    const given = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : {};
    const total = tok.a.length;
    const picks = tok.a.map((_, i) => {
      const c = given[i];
      return Number.isInteger(c) && c >= 0 && c < 8 ? c : null;
    });
    const score = picks.filter((c, i) => c === tok.a[i]).length;
    const answered = picks.filter((c) => c !== null).length;

    // Explanations are only needed for what the student got wrong or skipped.
    const wrongIdx = picks.map((c, i) => (c === tok.a[i] ? -1 : i)).filter((i) => i >= 0);
    const loaded = wrongIdx.length ? await loadQuestions(wrongIdx.map((i) => tok.r[i])) : [];
    const whyByRef = new Map(loaded.map((q) => [q.ref, q.why]));
    const review = tok.a.map((correct, i) => ({
      i, correct, chosen: picks[i], why: picks[i] === correct ? '' : whyByRef.get(tok.r[i]) || '',
    }));

    // One result per subject. With several subjects the score is also given the JAMB way: each subject out of 100.
    const bySubject = tok.s.map((sub, si) => {
      const idx = tok.a.map((_, i) => i).filter((i) => tok.g[i] === si);
      const right = idx.filter((i) => picks[i] === tok.a[i]).length;
      const done = idx.filter((i) => picks[i] !== null).length;
      return { key: sub.k, name: sub.n, score: right, total: idx.length, answered: done };
    });

    let saved = false;
    const rows = bySubject.filter((x) => x.answered > 0 && x.total > 0).map((x) => ({
      // The token id plus the subject is the row id, so handing the same practice in twice saves it once.
      id: `${tok.id}:${x.key}`, clerk_id: userId, track: tok.t, subject: x.key, subject_name: x.name, mode: tok.m, total: x.total, correct: x.score,
    }));
    if (rows.length) {
      const { error } = await db().from('practice_attempts').insert(rows);
      saved = !error;
    }
    const member = await getMember(userId);
    return NextResponse.json({
      score, total, answered, review, bySubject, saved,
      subject: tok.s.map((x) => x.n).join(', '), name: member?.display_name || '',
    });
  }

  return bad('Bad request');
}import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../../lib/supabase';
import { sameOrigin } from '../../../lib/guard';
import { getMember } from '../../../lib/member';
import { getAccess } from '../../../lib/access';
import { loadQuestions, makeToken, pickQuestions, readToken, MAX_QUESTIONS, MAX_SUBJECTS, MAX_TOTAL } from '../../../lib/practice';

const bad = (msg, status = 400) => NextResponse.json({ error: msg }, { status });

// Custom practice for a signed-in student, with up to 4 subjects at once.
//   start  : pick random questions for each subject and hand back a signed token
//   submit : mark the answers on the server and save one score per subject for the leaderboards
export async function POST(req) {
  const { userId } = await auth();
  if (!userId) return bad('Please sign in again.', 401);
  if (!sameOrigin(req)) return bad('Request refused.', 403);
  let body;
  try { body = await req.json(); } catch { return bad('Bad request'); }

  if (body.action === 'start') {
    const member = await getMember(userId);
    if (!member) return bad('Finish setting up your account first.', 403);
    const acc = await getAccess(userId);
    if (!acc.allowed) return bad('Your free trial has ended. Pick a plan to keep practising.', 402);
    const mode = body.mode === 'exam' ? 'exam' : 'study';
    const keys = [...new Set((Array.isArray(body.subjects) ? body.subjects : [body.subject]).map((k) => String(k || '').slice(0, 120)).filter(Boolean))];
    if (!keys.length || keys.length > MAX_SUBJECTS) return bad(`Pick between 1 and ${MAX_SUBJECTS} subjects.`);

    // How many questions per subject: a number for each subject (counts), or one number for all of them (count).
    const each = body.counts && typeof body.counts === 'object' ? body.counts : null;
    const want = keys.map((k) => Math.round(Number(each ? each[k] : body.count)));
    if (want.some((n) => !Number.isFinite(n) || n < 1 || n > MAX_QUESTIONS)) return bad(`Choose between 1 and ${MAX_QUESTIONS} questions for each subject.`);
    const total = want.reduce((n, x) => n + x, 0);
    if (total > MAX_TOTAL) return bad(`That is ${total} questions. The most in one go is ${MAX_TOTAL}, so choose fewer.`);

    const picks = await Promise.all(keys.map((k, i) => pickQuestions(member.track, member.school, k, want[i])));
    if (picks.some((p) => !p || !p.questions.length)) return bad('One of those subjects has no questions yet.', 404);

    // Questions stay grouped by subject, in the order the student chose them, like the real exam.
    const qs = [];
    const g = [];
    picks.forEach((p, si) => p.questions.forEach((q) => { qs.push(q); g.push(si); }));
    const subjects = picks.map((p, si) => ({ key: p.subject.key, name: p.subject.name, count: g.filter((x) => x === si).length }));

    const token = makeToken({
      u: userId, t: member.track, m: mode, s: subjects.map((x) => ({ k: x.key, n: x.name })),
      r: qs.map((q) => q.ref), a: qs.map((q) => q.a), g,
    });
    return NextResponse.json({
      token,
      subjects,
      questions: qs.map((q, i) => ({ i, g: g[i], q: q.q, o: q.o, img: q.img })),
      // Study mode shows each answer at once, so it gets the key now. Exam mode only gets it after hand-in.
      key: mode === 'study' ? qs.map((q) => ({ a: q.a, why: q.why })) : undefined,
    });
  }

  if (body.action === 'submit') {
    const tok = readToken(body.token, userId);
    if (!tok) return bad('This practice has expired. Start a new one.', 400);
    const given = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : {};
    const total = tok.a.length;
    const picks = tok.a.map((_, i) => {
      const c = given[i];
      return Number.isInteger(c) && c >= 0 && c < 8 ? c : null;
    });
    const score = picks.filter((c, i) => c === tok.a[i]).length;
    const answered = picks.filter((c) => c !== null).length;

    // Explanations are only needed for what the student got wrong or skipped.
    const wrongIdx = picks.map((c, i) => (c === tok.a[i] ? -1 : i)).filter((i) => i >= 0);
    const loaded = wrongIdx.length ? await loadQuestions(wrongIdx.map((i) => tok.r[i])) : [];
    const whyByRef = new Map(loaded.map((q) => [q.ref, q.why]));
    const review = tok.a.map((correct, i) => ({
      i, correct, chosen: picks[i], why: picks[i] === correct ? '' : whyByRef.get(tok.r[i]) || '',
    }));

    // One result per subject. With several subjects the score is also given the JAMB way: each subject out of 100.
    const bySubject = tok.s.map((sub, si) => {
      const idx = tok.a.map((_, i) => i).filter((i) => tok.g[i] === si);
      const right = idx.filter((i) => picks[i] === tok.a[i]).length;
      const done = idx.filter((i) => picks[i] !== null).length;
      return { key: sub.k, name: sub.n, score: right, total: idx.length, answered: done };
    });

    let saved = false;
    const rows = bySubject.filter((x) => x.answered > 0 && x.total > 0).map((x) => ({
      // The token id plus the subject is the row id, so handing the same practice in twice saves it once.
      id: `${tok.id}:${x.key}`, clerk_id: userId, track: tok.t, subject: x.key, subject_name: x.name, mode: tok.m, total: x.total, correct: x.score,
    }));
    if (rows.length) {
      const { error } = await db().from('practice_attempts').insert(rows);
      saved = !error;
    }
    const member = await getMember(userId);
    return NextResponse.json({
      score, total, answered, review, bySubject, saved,
      subject: tok.s.map((x) => x.n).join(', '), name: member?.display_name || '',
    });
  }

  return bad('Bad request');
}