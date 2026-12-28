import { useEffect } from "react";
import { useLocation, createBrowserRouter, Outlet } from "react-router-dom";
import { RootLayout } from "@/components/layout/RootLayout";
import { ROUTES } from "@/constants/routes";
import { HomePage } from "@/pages/HomePage";
import { DomainsPage } from "@/pages/DomainsPage";
import { DomainDetailPage } from "@/pages/DomainDetailPage";
import { ProblemStatementDetailPage } from "@/pages/ProblemStatementDetailPage";
import { FirstYearPage } from "@/pages/FirstYearPage";
import { FirstYearProblemStatementDetailPage } from "@/pages/FirstYearProblemStatementDetailPage";
import { TeamPage } from "@/pages/TeamPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { AdminLoginPage } from "@/pages/AdminLoginPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { CoordinatorLoginPage } from "@/pages/CoordinatorLoginPage";
import { CoordinatorDashboardPage } from "@/pages/CoordinatorDashboardPage";
import { SamplePptPage } from "@/pages/SamplePptPage";
import { TasksPage } from "@/pages/TasksPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

/**
 * Resets scroll position on every pathname change (including detail pages).
 * Uses instant scrolling so deep links and route changes always start at the top.
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

/**
 * Route groups:
 *  - Public site (RootLayout: navbar, footer, register pill)
 *  - Admin console (/admin, /admin/login) — full-screen, independent chrome
 *  - Coordinator task adder (/task_adder, /task_adder/login) — independent chrome
 */
export const router = createBrowserRouter([
  /* ---------- Admin console (independent of the public site) ---------- */
  {
    element: (
      <>
        <ScrollToTop />
        <Outlet />
      </>
    ),
    children: [
      { path: ROUTES.ADMIN_LOGIN, element: <AdminLoginPage /> },
      { path: ROUTES.ADMIN_DASHBOARD, element: <AdminDashboardPage /> },
      { path: ROUTES.TASK_ADDER_LOGIN, element: <CoordinatorLoginPage /> },
      { path: ROUTES.TASK_ADDER, element: <CoordinatorDashboardPage /> },
    ],
  },

  /* ---------- Public website ---------- */
  {
    element: (
      <>
        <ScrollToTop />
        <RootLayout />
      </>
    ),
    children: [
      { path: ROUTES.HOME, element: <HomePage /> },
      { path: ROUTES.DOMAINS, element: <DomainsPage /> },
      { path: ROUTES.DOMAIN_DETAIL, element: <DomainDetailPage /> },
      {
        path: ROUTES.PROBLEM_STATEMENT_DETAIL,
        element: <ProblemStatementDetailPage />,
      },
      { path: ROUTES.FIRST_YEAR, element: <FirstYearPage /> },
      {
        path: ROUTES.FIRST_YEAR_PS_DETAIL,
        element: <FirstYearProblemStatementDetailPage />,
      },
      { path: ROUTES.TEAM, element: <TeamPage /> },
      { path: ROUTES.REGISTER, element: <RegisterPage /> },
      { path: ROUTES.SAMPLE_PPT, element: <SamplePptPage /> },
      { path: ROUTES.TASKS, element: <TasksPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
