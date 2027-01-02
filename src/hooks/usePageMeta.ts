import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";
import { findDomain, findProblemStatement } from "@/data/heroDomains";

const SITE = "UDBHAV 2K27";
/** The one address search engines should list, wherever the site is opened. */
const ORIGIN = "https://srkrcsi.online";
const NOT_FOUND = `Page not found | ${SITE}`;

/** The path without slashes at its end. */
const cleanPath = (pathname: string) => pathname.replace(/(.)\/+$/, "$1");

const DEFAULT = {
  title: `${SITE} | National Level Hackathon | SRKR CSI Club`,
  description: siteConfig.description,
};

function metaFor(pathname: string): { title: string; description: string } {
  const page = (name: string, description: string = DEFAULT.description) => ({
    title: `${name} | ${SITE}`,
    description,
  });
  switch (cleanPath(pathname)) {
    case ROUTES.HOME:
      return DEFAULT;
    case ROUTES.DOMAINS:
      return page(
        "Problem Statements",
        "All UDBHAV 2K27 problem statements across five hackathon domains.",
      );
    case ROUTES.FIRST_YEAR: {
      const track = findDomain("first-year")!;
      return page(track.name, track.description);
    }
    case ROUTES.IMPORTANT_DATES:
      return page(
        "Important Dates",
        "Registration, PPT submission, evaluation and final dates of UDBHAV 2K27.",
      );
    case ROUTES.REGISTER:
      return page(
        "Register",
        "Register your team of 4–6 Avengers for UDBHAV 2K27.",
      );
    case ROUTES.ROUND_2:
      return page(
        "Find Your Team",
        "See your UDBHAV 2K27 Team ID and payment status.",
      );
    case ROUTES.CORRECT_PAYMENT:
      return page(
        "Correct Your Payment",
        "Correct and resubmit your UDBHAV 2K27 payment.",
      );
    case ROUTES.SAMPLE_PPT:
      return page("Sample PPT");
    case ROUTES.TASK_BOARD:
      return page("Hackathon Task Board");
    case ROUTES.PAYMENT_STATUS:
      return page("Know Your Payment Status");
    case ROUTES.PPT_SUBMISSION:
      return page("PPT Submission");
    case ROUTES.ADMIN_LOGIN:
      return page("Admin Sign In");
    case ROUTES.ADMIN_DASHBOARD:
      return page("Admin Panel");
    case ROUTES.TASK_ADDER_LOGIN:
      return page("Lab Lead / Tech Lead Sign In");
    case ROUTES.TASK_ADDER:
      return page("Lab Lead / Tech Lead");
    case ROUTES.VERIFIER_LOGIN:
      return page("Payment Verifier Sign In");
    case ROUTES.VERIFIER_SET_PASSWORD:
      return page("Set Your Password");
    case ROUTES.VERIFIER:
      return page("Payment Verifier");
    case ROUTES.PRIVACY_POLICY:
      return page(
        "Privacy Policy",
        "What UDBHAV 2K27 collects from teams, why, who can see it and how to ask for changes.",
      );
    case ROUTES.TASKS:
      return page("Tasks");
  }
  // Detail pages end in a problem statement or domain ID.
  const id = pathname.split("/").filter(Boolean).at(-1);
  const ps = findProblemStatement(id);
  if (ps) return page(ps.title, `${ps.id}: ${ps.title}`);
  const domain = findDomain(id);
  if (domain) return page(domain.name, domain.description);
  return { title: NOT_FOUND, description: DEFAULT.description };
}

/** One canonical link in the head; none for a page that does not exist. */
function setCanonical(url: string | null) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!url) return link?.remove();
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.append(link);
  }
  link.href = url;
}

/** Keeps the title, description and canonical URL in step with the route. */
export function usePageMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const { title, description } = metaFor(pathname);
    document.title = title;
    for (const [selector, value] of [
      ['meta[name="description"]', description],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
    ]) {
      document.querySelector(selector!)?.setAttribute("content", value!);
    }
    setCanonical(title === NOT_FOUND ? null : ORIGIN + cleanPath(pathname));
  }, [pathname]);
}
