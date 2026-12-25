export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  DOMAINS: '/domains',
  DOMAIN_DETAIL: '/domains/:domainId',
  PROBLEM_STATEMENT_DETAIL: '/problem-statements/:psId',
  GALLERY: '/gallery',
  TEAM: '/team',
  REGISTER: '/register',
} as const;

export const buildDomainRoute = (domainId: string) => `/domains/${domainId}`;
export const buildProblemStatementRoute = (psId: string) =>
  `/problem-statements/${psId}`;
