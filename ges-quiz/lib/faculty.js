import { db } from './supabase';
import { subjectKey } from './jambsubjects';

// Faculties students can pick from, in A to Z order. Hidden ones are left out unless asked for.
export async function listFaculties({ hidden = false } = {}) {
  let q = db().from('faculties').select('id, name, hidden').order('name');
  if (!hidden) q = q.eq('hidden', false);
  const { data } = await q;
  return data || [];
}

// The faculty and semester a student chose. Kept apart from getMember so that file stays as it is.
export async function getAcademic(clerkId) {
  if (!clerkId) return { faculty_id: null, semester: null, faculty: null };
  const { data } = await db().from('members').select('faculty_id, semester').eq('clerk_id', clerkId).maybeSingle();
  let faculty = null;
  if (data?.faculty_id) {
    const { data: f } = await db().from('faculties').select('name').eq('id', data.faculty_id).maybeSingle();
    faculty = f?.name || null;
  }
  return { faculty_id: data?.faculty_id || null, semester: data?.semester || null, faculty };
}

// Which university courses a student should not see: wrong semester, wrong level, or a course that belongs
// to other faculties. A course with nothing set stays visible, and so does a student who has not chosen yet.
export async function courseFilter(member, academic) {
  const hiddenIds = new Set();
  const hiddenKeys = new Set();
  if (!member || member.track !== 'university') return { hiddenIds, hiddenKeys };

  const [{ data: subs }, { data: links }] = await Promise.all([
    db().from('study_subjects').select('id, name, level, semester').eq('exam', 'university'),
    db().from('course_faculties').select('subject_id, faculty_id').limit(20000),
  ]);
  const tags = new Map();
  for (const l of links || []) {
    if (!tags.has(l.subject_id)) tags.set(l.subject_id, new Set());
    tags.get(l.subject_id).add(l.faculty_id);
  }
  const visibleKeys = new Set();
  for (const s of subs || []) {
    const t = tags.get(s.id);
    const hide =
      (s.semester && academic?.semester && s.semester !== academic.semester) ||
      (s.level && member.class_level && s.level !== String(member.class_level)) ||
      (t && t.size && academic?.faculty_id && !t.has(academic.faculty_id));
    if (hide) hiddenIds.add(s.id);
    else visibleKeys.add(subjectKey(s.name));
  }
  for (const s of subs || []) if (hiddenIds.has(s.id) && !visibleKeys.has(subjectKey(s.name))) hiddenKeys.add(subjectKey(s.name));
  return { hiddenIds, hiddenKeys };
}