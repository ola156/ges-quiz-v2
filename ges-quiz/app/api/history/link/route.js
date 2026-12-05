import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { db } from '../../../../lib/supabase';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Remembers that this browser's quiz scores belong to the signed-in student.
export async function POST(req) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  const clientId = typeof b.clientId === 'string' ? b.clientId.trim().toLowerCase() : '';
  if (!UUID_RE.test(clientId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 });

  const { data: have } = await db().from('client_links').select('clerk_id').eq('client_id', clientId).maybeSingle();
  if (have) return NextResponse.json({ changed: false }); // already linked, to this student or another: never moved
  const { error } = await db().from('client_links').insert({ client_id: clientId, clerk_id: userId });
  if (error) return NextResponse.json({ changed: false });
  return NextResponse.json({ changed: true });
}