import { createBrowserRouter } from 'react-router-dom';
import { RootLayout } from '@/components/layout/RootLayout';
import { ROUTES } from '@/constants/routes';
import { HomePage } from '@/pages/HomePage';
import { AboutPage } from '@/pages/AboutPage';
import { DomainsPage } from '@/pages/DomainsPage';
import { DomainDetailPage } from '@/pages/DomainDetailPage';
import { ProblemStatementDetailPage } from '@/pages/ProblemStatementDetailPage';
import { GalleryPage } from '@/pages/GalleryPage';
import { TeamPage } from '@/pages/TeamPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        path: ROUTES.HOME,
        element: <HomePage />,
      },
      {
        path: ROUTES.ABOUT,
        element: <AboutPage />,
      },
      {
        path: ROUTES.DOMAINS,
        element: <DomainsPage />,
      },
      {
        path: ROUTES.DOMAIN_DETAIL,
        element: <DomainDetailPage />,
      },
      {
        path: ROUTES.PROBLEM_STATEMENT_DETAIL,
        element: <ProblemStatementDetailPage />,
      },
      {
        path: ROUTES.GALLERY,
        element: <GalleryPage />,
      },
      {
        path: ROUTES.TEAM,
        element: <TeamPage />,
      },
      {
        path: ROUTES.REGISTER,
        element: <RegisterPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
