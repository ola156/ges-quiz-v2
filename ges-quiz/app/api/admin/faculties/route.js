import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '../../../../lib/supabase';
import { isAdmin } from '../../../../lib/admin';
import { ALL_LEVELS } from '../../../../lib/levels';

const deny = () => NextResponse.json({ error: 'Wrong password' }, { status: 401 });
const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const text = (v, n) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, n) : '');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'course';

// Faculties and the university courses with their faculty, level and semester.
export async function GET(req) {
  if (!(await isAdmin(req))) return deny();
  const supabase = db();
  const [{ data: faculties }, { data: courses }, { data: links }, { data: members }] = await Promise.all([
    supabase.from('faculties').select('id, name, hidden').order('name'),
    supabase.from('study_subjects').select('id, name, school, level, semester, published').eq('exam', 'university').order('name'),
    supabase.from('course_faculties').select('subject_id, faculty_id').limit(20000),
    supabase.from('members').select('faculty_id').eq('role', 'student').not('faculty_id', 'is', null).limit(20000),
  ]);
  const students = new Map();
  for (const m of members || []) students.set(m.faculty_id, (students.get(m.faculty_id) || 0) + 1);
  const tags = new Map();
  for (const l of links || []) tags.set(l.subject_id, [...(tags.get(l.subject_id) || []), l.faculty_id]);
  return NextResponse.json({
    faculties: (faculties || []).map((f) => ({ ...f, students: students.get(f.id) || 0 })),
    courses: (courses || []).map((c) => ({ ...c, facultyIds: tags.get(c.id) || [] })),
  });
}

async function validFaculties(supabase, ids) {
  const want = [...new Set((Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string'))].slice(0, 40);
  if (!want.length) return [];
  const { data } = await supabase.from('faculties').select('id').in('id', want);
  return (data || []).map((f) => f.id);
}

async function setTags(supabase, subjectId, facultyIds) {
  const del = await supabase.from('course_faculties').delete().eq('subject_id', subjectId);
  if (del.error) return del.error;
  if (!facultyIds.length) return null;
  const ins = await supabase.from('course_faculties').insert(facultyIds.map((f) => ({ subject_id: subjectId, faculty_id: f })));
  return ins.error || null;
}

const levelOf = (v) => (ALL_LEVELS.includes(String(v)) ? String(v) : null);
const semesterOf = (v) => (v === 'first' || v === 'second' ? v : null);

export async function POST(req) {
  if (!(await isAdmin(req))) return deny();
  let b;
  try { b = await req.json(); } catch { return bad('Bad request'); }
  const supabase = db();

  if (b.action === 'addFaculty') {
    const name = text(b.name, 80);
    if (!name) return bad('Type the faculty name.');
    const { error } = await supabase.from('faculties').insert({ id: randomUUID(), name });
    if (error) return bad(error.code === '23505' ? 'That faculty already exists.' : 'Could not add it.', error.code === '23505' ? 409 : 500);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'renameFaculty') {
    const name = text(b.name, 80);
    if (!b.id || !name) return bad('Type the faculty name.');
    const { error } = await supabase.from('faculties').update({ name }).eq('id', b.id);
    if (error) return bad(error.code === '23505' ? 'That name is already used.' : 'Could not rename it.', error.code === '23505' ? 409 : 500);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'hideFaculty') {
    if (!b.id) return bad('Bad request');
    const { error } = await supabase.from('faculties').update({ hidden: Boolean(b.hidden) }).eq('id', b.id);
    return error ? bad('Could not save.', 500) : NextResponse.json({ ok: true });
  }

  if (b.action === 'deleteFaculty') {
    if (!b.id) return bad('Bad request');
    const { error } = await supabase.from('faculties').delete().eq('id', b.id);
    return error ? bad('Could not delete it.', 500) : NextResponse.json({ ok: true });
  }

  if (b.action === 'addCourse') {
    const name = text(b.name, 120);
    if (!name) return bad('Type the course name, for example CHM 101 General Chemistry.');
    const facultyIds = await validFaculties(supabase, b.facultyIds);
    const base = slugify(name);
    let id = randomUUID();
    let slug = base;
    for (let n = 2; n < 20; n++) {
      const { error } = await supabase.from('study_subjects').insert({
        id, exam: 'university', school: null, slug, name, published: true, position: 0,
        level: levelOf(b.level), semester: semesterOf(b.semester),
      });
      if (!error) break;
      if (error.code !== '23505') return bad('Could not add the course.', 500);
      slug = `${base}-${n}`;
      id = randomUUID();
    }
    const tagErr = await setTags(supabase, id, facultyIds);
    if (tagErr) return bad('The course was added but its faculties were not saved. Edit it to try again.', 500);
    return NextResponse.json({ ok: true, id });
  }

  if (b.action === 'saveCourse') {
    if (!b.id) return bad('Bad request');
    const facultyIds = await validFaculties(supabase, b.facultyIds);
    const { error } = await supabase.from('study_subjects').update({ level: levelOf(b.level), semester: semesterOf(b.semester) }).eq('id', b.id);
    if (error) return bad('Could not save.', 500);
    const tagErr = await setTags(supabase, b.id, facultyIds);
    return tagErr ? bad('Could not save the faculties.', 500) : NextResponse.json({ ok: true });
  }

  return bad('Unknown action');
}