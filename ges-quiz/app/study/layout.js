import AppFrame from '../../components/AppFrame';
import AccessGate from '../../components/AccessGate';

export const dynamic = 'force-dynamic';

export default function Layout({ children }) {
  return <AppFrame><AccessGate>{children}</AccessGate></AppFrame>;
}