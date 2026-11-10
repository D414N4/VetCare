import { lazy, Suspense, type ReactNode } from 'react';
import { Center, Loader } from '@mantine/core';
import type { Rol } from '@vetcare/shared';
import { Outlet } from 'react-router';
import { useAuth } from './AuthContext';

const ForbiddenPage = lazy(async () => ({
  default: (await import('../features/system/ForbiddenPage')).Component,
}));

export function RequireRole({ roles, children }: { roles: Rol[]; children?: ReactNode }) {
  return useAuth().hasRole(...roles) ? (
    (children ?? <Outlet />)
  ) : (
    <Suspense
      fallback={
        <Center mih="60dvh">
          <Loader aria-label="Se încarcă" />
        </Center>
      }
    >
      <ForbiddenPage />
    </Suspense>
  );
}
