import { auth } from '@clerk/nextjs/server';
import AppFrame from '../../components/AppFrame';
import AccessGate from '../../components/AccessGate';

export const dynamic = 'force-dynamic';

// Signed-in people get the app frame, and the pay screen once their trial is over.
export default async function Layout({ children }) {
  const { userId } = await auth();
  return userId ? <AppFrame><AccessGate>{children}</AccessGate></AppFrame> : <main className="wrap">{children}</main>;
}