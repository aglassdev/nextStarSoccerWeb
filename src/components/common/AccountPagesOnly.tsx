import { Navigate, useLocation } from 'react-router-dom';
import LoadingScreen from './LoadingScreen';
import { SIGN_IN_PATH } from '../../constants/features';
import { PORTAL_PATH, useAccountAccess } from '../../services/accountAccess';

// Wraps the website's account pages, which are for coaches and admins only.
// Parents and players are sent to their Payment Portal instead, and anyone
// signed out to the /user sign-in (coming back here afterwards).
const AccountPagesOnly = ({ children }: { children: React.ReactNode }) => {
  const access = useAccountAccess();
  const { pathname } = useLocation();
  if (access === 'loading') return <LoadingScreen message="Loading..." />;
  if (access === 'signedOut') return <Navigate to={SIGN_IN_PATH} replace state={{ from: pathname }} />;
  if (access === 'payments') return <Navigate to={PORTAL_PATH} replace />;
  return <>{children}</>;
};

export default AccountPagesOnly;
