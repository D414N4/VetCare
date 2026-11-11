import { createBrowserRouter } from 'react-router';
import { Center, Loader } from '@mantine/core';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { AppLayout } from './components/AppLayout';
import { navigation } from './components/navigation';
import { RouteErrorPage } from './features/system/RouteErrorPage';

const fallback = () => (
  <Center mih="100dvh">
    <Loader aria-label="Se încarcă" />
  </Center>
);
const inProgress = () => import('./features/system/InProgressPage');
const catalogPages: Record<string, typeof inProgress> = {
  '/': () => import('./features/dashboard/DashboardPage'),
  '/programari': () => import('./features/programari/ProgramariPage'),
  '/consultatii': () => import('./features/consultatii/ConsultatiiPage'),
  '/vaccinari': () => import('./features/vaccinari/VaccinariPage'),
  '/proprietari': () => import('./features/proprietari/ProprietariPage'),
  '/animale': () => import('./features/animale/AnimalePage'),
  '/medici': () => import('./features/medici/MediciPage'),
  '/servicii': () => import('./features/servicii/ServiciiPage'),
  '/medicamente': () => import('./features/medicamente/MedicamentePage'),
  '/facturi': () => import('./features/facturi/FacturiPage'),
  '/administrare/specii': () => import('./features/administrare/SpeciiPage'),
  '/rapoarte/rapeluri': () => import('./features/rapoarte/RapeluriPage'),
  '/rapoarte/incasari': () => import('./features/rapoarte/IncasariPage'),
  '/rapoarte/ocupare': () => import('./features/rapoarte/OcuparePage'),
  '/rapoarte/stoc': () => import('./features/rapoarte/StocPage'),
  '/rapoarte/specii': () => import('./features/rapoarte/StatisticiSpeciiPage'),
};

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
                lazy:
                  item.path === '/administrare/utilizatori'
                    ? () => import('./features/administrare/UtilizatoriPage')
                    : (catalogPages[item.path] ?? inProgress),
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
