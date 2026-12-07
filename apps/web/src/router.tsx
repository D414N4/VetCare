import { createBrowserRouter } from 'react-router';
import { Center, Loader } from '@mantine/core';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { AppLayout } from './components/AppLayout';
import { navigation } from './components/navigation';
import { pages } from './pages';
import { RouteErrorPage } from './features/system/RouteErrorPage';

const fallback = () => (
  <Center mih="100dvh">
    <Loader aria-label="Se încarcă" />
  </Center>
);

export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: () => import('./features/auth/LoginPage'),
    HydrateFallback: fallback,
    errorElement: <RouteErrorPage />,
  },
  {
    element: <RequireAuth />,
    HydrateFallback: fallback,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AppLayout />,
        children: [
          ...navigation.map((item) => ({
            element: <RequireRole roles={item.roles} />,
            children: [
              {
                path: item.path,
                lazy: pages[item.path],
              },
            ],
          })),
          {
            path: '/proprietari/:id',
            lazy: () => import('./features/proprietari/ProprietarDetailPage'),
          },
          { path: '/animale/:id', lazy: () => import('./features/animale/AnimalDetailPage') },
          {
            path: '/consultatii/:id',
            lazy: () => import('./features/consultatii/ConsultatiePage'),
          },
          { path: '/facturi/:id', lazy: () => import('./features/facturi/FacturaPage') },
          { path: '/profil', lazy: () => import('./features/auth/ProfilPage') },
          { path: '/403', lazy: () => import('./features/system/ForbiddenPage') },
          { path: '*', lazy: () => import('./features/system/NotFoundPage') },
        ],
      },
    ],
  },
]);
