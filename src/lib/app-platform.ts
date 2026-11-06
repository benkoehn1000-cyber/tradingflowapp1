/** Presentation routing only: user-agent detection is not an authorization boundary. */

/**
 * Switch for the browser info page. false = deactivated (app opens everywhere),
 * true = ordinary browsers see the info page. The page itself is kept in
 * src/components/AppWebsite.tsx, so flipping this back restores it unchanged.
 */
export const APP_ONLY_GATE_ENABLED = false;

export function isDespiaApp(userAgent: string): boolean {
  return /despia/i.test(userAgent);
}

export function isPublicWebsitePath(pathname: string): boolean {
  return /^\/legal(?:[/.]|$)/.test(pathname) || /^\/share\/[^/]+\/?$/.test(pathname) || pathname === "/lovable/connector";
}

export function isAuthReturn(pathname: string, search: string, hash: string): boolean {
  if (pathname !== "/login" && pathname !== "/") return false;
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  return [query, fragment].some((params) => ["code", "access_token", "error", "error_description"].some((key) => params.has(key)));
}