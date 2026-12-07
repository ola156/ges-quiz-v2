import { auth } from '@clerk/nextjs/server';
import { getAccess } from '../lib/access';
import { getMember } from '../lib/member';
import PayScreen from './PayScreen';

// Shows the pay screen instead of the page when a student's trial is over. Tutors and open periods pass straight through.
export default async function AccessGate({ children }) {
  const { userId } = await auth();
  if (!userId) return children;
  const a = await getAccess(userId);
  if (a.allowed) return children;
  const member = await getMember(userId);
  return <PayScreen userId={userId} track={member?.track} locked />;
}