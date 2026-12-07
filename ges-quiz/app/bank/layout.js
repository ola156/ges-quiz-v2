import { auth } from '@clerk/nextjs/server';
import AppFrame from '../../components/AppFrame';
import AccessGate from '../../components/AccessGate';

export const dynamic = 'force-dynamic';

// Signed-in people get the app frame, and the pay screen once their trial is over.
// Visitors without an account still see the bank, on a wider plain page.
export default async function Layout({ children }) {
  const { userId } = await auth();
  return userId ? <AppFrame><AccessGate>{children}</AccessGate></AppFrame> : <main className="wrap" style={{ maxWidth: 1100 }}>{children}</main>;
}