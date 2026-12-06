import { auth } from '@clerk/nextjs/server';
import AppFrame from '../../components/AppFrame';

export const dynamic = 'force-dynamic';

// Signed-in people get the app frame. Visitors without an account still see the bank, on a wider plain page.
export default async function Layout({ children }) {
  const { userId } = await auth();
  return userId ? <AppFrame>{children}</AppFrame> : <main className="wrap" style={{ maxWidth: 1100 }}>{children}</main>;
}