import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AppFrame from '../../components/AppFrame';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  return <AppFrame>{children}</AppFrame>;
}