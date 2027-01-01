const STATIC_ANALYTICS_ROUTES = new Set([
  "/",
  "/landing-3d",
  "/landing-backup",
  "/problems",
  "/system-design-interview",
  "/system-design-practice",
  "/ai-system-design-interview",
  "/kubernetes-architecture",
  "/about",
  "/create-problem",
  "/learning-paths",
  "/diagrams",
  "/admin",
  "/profile",
]);

const DYNAMIC_ANALYTICS_ROUTES: Array<[RegExp, string]> = [
  [/^\/problems\/[^/]+$/, "/problems/:slug"],
  [/^\/learning-paths\/[^/]+$/, "/learning-paths/:slug"],
  [/^\/challenges\/[^/]+$/, "/challenges/:id"],
  [/^\/playground\/[^/]+$/, "/playground/:id"],
  [/^\/public\/[^/]+$/, "/public/:id"],
];

const normalizePathname = (pathname: string): string => {
  const withoutTrailingSlash = pathname.toLowerCase().replace(/\/+$/, "");
  return withoutTrailingSlash || "/";
};

const SENSITIVE_AUTH_ROUTES = new Set([
  "/auth",
  "/auth/callback",
  "/verify-email",
]);

export const isSensitiveAuthRoute = (pathname: string): boolean =>
  SENSITIVE_AUTH_ROUTES.has(normalizePathname(pathname));

export const getSafeAnalyticsRoute = (pathname: string): string => {
  const normalizedPath = normalizePathname(pathname);
  if (
    STATIC_ANALYTICS_ROUTES.has(normalizedPath) ||
    isSensitiveAuthRoute(normalizedPath)
  ) {
    return normalizedPath;
  }

  return (
    DYNAMIC_ANALYTICS_ROUTES.find(([pattern]) =>
      pattern.test(normalizedPath),
    )?.[1] ?? "/unknown"
  );
};

export const getSafeAnalyticsLocation = (location: {
  origin: string;
  pathname: string;
}): { pageUrl: string; route: string } => {
  const route = getSafeAnalyticsRoute(location.pathname);
  return { pageUrl: `${location.origin}${route}`, route };
};

export const getSafeAnalyticsUrl = (value: string): string => {
  try {
    const url = new URL(value);
    if (url.origin === "null") return "";
    return `${url.origin}${getSafeAnalyticsRoute(url.pathname)}`;
  } catch {
    return "";
  }
};
