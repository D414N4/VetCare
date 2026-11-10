import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext';

export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  return isAuthenticated ? (
    <Outlet />
  ) : (
    <Navigate
      replace
      to={`/login?redirect=${encodeURIComponent(location.pathname + location.search + location.hash)}`}
    />
  );
}
