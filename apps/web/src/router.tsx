import { createBrowserRouter, Navigate } from 'react-router';
import { Center, Loader } from '@mantine/core';

export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: () => import('./features/auth/LoginPage'),
    HydrateFallback: () => (
      <Center mih="100dvh">
        <Loader aria-label="Se încarcă" />
      </Center>
    ),
  },
  { path: '*', element: <Navigate to="/login" replace /> },
]);
