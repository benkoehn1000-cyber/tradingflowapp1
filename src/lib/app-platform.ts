/** Presentation routing only: user-agent detection is not an authorization boundary. */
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