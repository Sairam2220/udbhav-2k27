import { useEffect } from "react";
import { useLocation, createBrowserRouter, Outlet } from "react-router-dom";
import { RootLayout } from "@/components/layout/RootLayout";
import { SmokeBackground } from "@/components/ui/SmokeBackground";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ROUTES } from "@/constants/routes";
import { DoomSealLoader } from "@/components/ui/DoomSealLoader";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Every page except the homepage is loaded on demand, so visitors do not
// download the admin console and registration wizard with the first page.
const domainsPage = async () => ({
  Component: (await import("@/pages/DomainsPage")).DomainsPage,
});
const domainDetailPage = async () => ({
  Component: (await import("@/pages/DomainDetailPage")).DomainDetailPage,
});
const problemStatementDetailPage = async () => ({
  Component: (await import("@/pages/ProblemStatementDetailPage"))
    .ProblemStatementDetailPage,
});
const firstYearPage = async () => ({
  Component: (await import("@/pages/FirstYearPage")).FirstYearPage,
});
const firstYearProblemStatementDetailPage = async () => ({
  Component: (await import("@/pages/FirstYearProblemStatementDetailPage"))
    .FirstYearProblemStatementDetailPage,
});
const importantDatesPage = async () => ({
  Component: (await import("@/pages/ImportantDatesPage")).ImportantDatesPage,
});
const registerPage = async () => ({
  Component: (await import("@/pages/RegisterPage")).RegisterPage,
});
const correctPaymentPage = async () => ({
  Component: (await import("@/pages/CorrectPaymentPage")).CorrectPaymentPage,
});
const round2Page = async () => ({
  Component: (await import("@/pages/Round2Page")).Round2Page,
});
const adminLoginPage = async () => ({
  Component: (await import("@/pages/AdminLoginPage")).AdminLoginPage,
});
const adminDashboardPage = async () => ({
  Component: (await import("@/pages/AdminDashboardPage")).AdminDashboardPage,
});
const coordinatorLoginPage = async () => ({
  Component: (await import("@/pages/CoordinatorLoginPage"))
    .CoordinatorLoginPage,
});
const coordinatorDashboardPage = async () => ({
  Component: (await import("@/pages/CoordinatorDashboardPage"))
    .CoordinatorDashboardPage,
});
const verifierLoginPage = async () => ({
  Component: (await import("@/pages/VerifierLoginPage")).VerifierLoginPage,
});
const verifierSetPasswordPage = async () => ({
  Component: (await import("@/pages/VerifierSetPasswordPage"))
    .VerifierSetPasswordPage,
});
const verifierDashboardPage = async () => ({
  Component: (await import("@/pages/VerifierDashboardPage"))
    .VerifierDashboardPage,
});
const samplePptPage = async () => ({
  Component: (await import("@/pages/SamplePptPage")).SamplePptPage,
});
const taskBoardPage = async () => ({
  Component: (await import("@/pages/TaskBoardPage")).TaskBoardPage,
});
const paymentStatusPage = async () => ({
  Component: (await import("@/pages/PaymentStatusPage")).PaymentStatusPage,
});
const pptSubmissionPage = async () => ({
  Component: (await import("@/pages/PptSubmissionPage")).PptSubmissionPage,
});
const privacyPolicyPage = async () => ({
  Component: (await import("@/pages/PrivacyPolicyPage")).PrivacyPolicyPage,
});
const tasksPage = async () => ({
  Component: (await import("@/pages/TasksPage")).TasksPage,
});

/**
 * Resets scroll position on every pathname change (including detail pages).
 * Uses instant scrolling so deep links and route changes always start at the top,
 * or at the section named in the URL hash.
 */
function ScrollToTop() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    // The browser would otherwise put a reloaded page back at its old offset.
    window.history.scrollRestoration = "manual";
  }, []);
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    // `key` changes on every navigation, so the same link works twice.
  }, [pathname, hash, key]);
  return null;
}

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-4 text-sm text-sage-muted">
      <DoomSealLoader size={120} label="Loading page" />
      <span>Loading…</span>
    </div>
  );
}

function StaffLayout() {
  usePageMeta();
  return (
    // Its own layer, or the page colour would cover the background.
    <div className="isolate">
      <ScrollToTop />
      <SmokeBackground />
      <Outlet />
    </div>
  );
}

/** Performs a full-page redirect from "/" to the static intro landing page. */
function IntroRedirect() {
  useEffect(() => {
    window.location.replace("/intro/index.html");
  }, []);
  return null;
}

/**
 * Route groups:
 *  - Root ("/") redirects to the static intro landing page (/intro/index.html)
 *  - Public site (RootLayout: navbar, footer, register pill)
 *  - Admin console (/admin, /admin/login) — full-screen, independent chrome
 *  - Lab Lead / Tech Lead (/task_adder, /task_adder/login) — independent chrome
 *  - Payment Verifier (/verifier, /verifier/login) — independent chrome
 */
export const router = createBrowserRouter([
  { path: "/", element: <IntroRedirect /> },
  { path: "/intro", element: <IntroRedirect /> },

  /* ---------- Admin console (independent of the public site) ---------- */
  {
    element: <StaffLayout />,
    children: [
      { path: ROUTES.ADMIN_LOGIN, lazy: adminLoginPage },
      { path: ROUTES.ADMIN_DASHBOARD, lazy: adminDashboardPage },
      { path: ROUTES.TASK_ADDER_LOGIN, lazy: coordinatorLoginPage },
      { path: ROUTES.TASK_ADDER, lazy: coordinatorDashboardPage },
      { path: ROUTES.VERIFIER_LOGIN, lazy: verifierLoginPage },
      { path: ROUTES.VERIFIER_SET_PASSWORD, lazy: verifierSetPasswordPage },
      { path: ROUTES.VERIFIER, lazy: verifierDashboardPage },
    ],
  },

  /* ---------- Public website ---------- */
  {
    HydrateFallback: RouteLoadingFallback,
    element: (
      <>
        <ScrollToTop />
        <RootLayout />
      </>
    ),
    children: [
      { path: ROUTES.HOME, element: <HomePage /> },
      { path: ROUTES.DOMAINS, lazy: domainsPage },
      { path: ROUTES.DOMAIN_DETAIL, lazy: domainDetailPage },
      {
        path: ROUTES.PROBLEM_STATEMENT_DETAIL,
        lazy: problemStatementDetailPage,
      },
      { path: ROUTES.FIRST_YEAR, lazy: firstYearPage },
      {
        path: ROUTES.FIRST_YEAR_PS_DETAIL,
        lazy: firstYearProblemStatementDetailPage,
      },
      { path: ROUTES.IMPORTANT_DATES, lazy: importantDatesPage },
      { path: ROUTES.REGISTER, lazy: registerPage },
      { path: ROUTES.ROUND_2, lazy: round2Page },
      { path: ROUTES.CORRECT_PAYMENT, lazy: correctPaymentPage },
      { path: ROUTES.SAMPLE_PPT, lazy: samplePptPage },
      { path: ROUTES.TASKS, lazy: tasksPage },
      { path: ROUTES.TASK_BOARD, lazy: taskBoardPage },
      { path: ROUTES.PPT_SUBMISSION, lazy: pptSubmissionPage },
      { path: ROUTES.PAYMENT_STATUS, lazy: paymentStatusPage },
      { path: ROUTES.PRIVACY_POLICY, lazy: privacyPolicyPage },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
