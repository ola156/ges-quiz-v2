import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../../../lib/supabase';
import { sameOrigin } from '../../../../lib/guard';

// Lets a university student switch between first and second semester.
export async function POST(req) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Request refused.' }, { status: 403 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  if (b.semester !== 'first' && b.semester !== 'second') return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const { error } = await db().from('members').update({ semester: b.semester }).eq('clerk_id', userId).eq('role', 'student').eq('track', 'university');
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}