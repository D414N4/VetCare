import { useRouteError } from 'react-router';
import { ErrorState } from '../../components/States';

export function RouteErrorPage() {
  return <ErrorState error={useRouteError()} onRetry={() => window.location.reload()} />;
}
