/**
 * Where to go after signing in. `callbackUrl` comes from the query string, so
 * only a path on this site counts; anything a browser could read as another
 * host falls back to the dashboard.
 */
export function safeCallbackUrl(raw: unknown): string {
  if (typeof raw !== "string" || !/^\/(?![/\\])/.test(raw) || /[\\\s]/.test(raw)) {
    return "/dashboard";
  }
  return raw;
}
