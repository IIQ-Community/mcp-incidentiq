/**
 * Diagnostic logging for the API client. Everything goes to stderr (stdout carries MCP JSON-RPC), and a
 * line holds only fixed text, the HTTP method, a status or error code, and a path with every caller value
 * replaced by `{value}`. Bodies, headers, error messages and query values are never logged (FERPA).
 */

/**
 * Every request path the server builds, with `*` where a caller value goes. A segment is kept in a log
 * line only where the matching template has that literal; tests/unit/api/log.test.ts fails when a path
 * literal in src/ is missing here.
 */
export const ROUTE_TEMPLATES: readonly string[] = [
  '/analytics/*',
  '/analytics/assets/by-audit-policy-coverage',
  '/analytics/assets/by-audit-status',
  '/analytics/assets/by-verification-location',
  '/analytics/assets/by-verification-type',
  '/analytics/reports',
  '/analytics/reports/*',
  '/analytics/reports/elements/*',
  '/assets',
  '/assets/*',
  '/assets/*/activities',
  '/assets/assettag/*',
  '/assets/assettag/search/*',
  '/assets/count',
  '/assets/counts',
  '/assets/favorites/*',
  '/assets/favorites/*/true',
  '/assets/for/*',
  '/assets/funding/types',
  '/assets/manufacturers/global',
  '/assets/rooms/*',
  '/assets/serial/*',
  '/assets/serial/search/*',
  '/assets/spares/assettag/*',
  '/assets/status/types',
  '/assets/storageunit/*/*',
  '/assets/types',
  '/categories',
  '/custom-fields',
  '/custom-fields/*',
  '/custom-fields/types',
  '/custom-fields/types/*',
  '/custom-fields/values/for/*/*',
  '/issues/*',
  '/issues/site',
  '/issues/types',
  '/issues/types/*',
  '/locations/*',
  '/locations/*/rooms',
  '/locations/all',
  '/locations/rooms',
  '/locations/rooms/*',
  '/locations/types',
  '/metrics',
  '/metrics/types',
  '/notifications',
  '/notifications/*/read',
  '/notifications/all-read',
  '/notifications/emails/for/ticket/*',
  '/notifications/unarchived',
  '/notifications/unread',
  '/parts',
  '/parts/*',
  '/parts/suppliers',
  '/parts/suppliers/*',
  '/purchaseorders',
  '/purchaseorders/*',
  '/sites/roles',
  '/slas',
  '/teams/*',
  '/teams/*/members',
  '/teams/all',
  '/tickets',
  '/tickets/*',
  '/tickets/*/assets',
  '/tickets/*/cancel',
  '/tickets/*/close',
  '/tickets/*/confirm-issue',
  '/tickets/*/mark-as-duplicate/*',
  '/tickets/*/mark-not-sensitive',
  '/tickets/*/mark-not-urgent',
  '/tickets/*/mark-sensitive',
  '/tickets/*/mark-urgent',
  '/tickets/*/sla',
  '/tickets/*/status/*',
  '/tickets/*/unassign-sla',
  '/tickets/*/unassign/*',
  '/tickets/*/unconfirm-issue',
  '/tickets/categories',
  '/tickets/new',
  '/tickets/priorities',
  '/tickets/statuses',
  '/tickets/wizards',
  '/tickets/wizards/site/*',
  '/users',
  '/users/*',
  '/users/agents',
  '/users/quick',
  '/users/search/*',
  '/users/views',
  '/views',
  '/views/assets',
  '/views/tickets',
  '/views/users',
];

const TEMPLATES = ROUTE_TEMPLATES.map((t) => t.split('/').filter(Boolean));
const ROOTS = new Set(TEMPLATES.map((t) => t[0]));
const VALUE = '{value}';

/**
 * Positions that are a route literal in EVERY template fitting these segments, or undefined when none fits.
 * A caller value can equal a route word: the asset tag "activities" gives /assets/assettag/activities, which
 * also fits the asset-activities template (assets, value, activities). A position that any fitting template
 * treats as a value is therefore never printed.
 */
function literalPositions(segments: string[]): boolean[] | undefined {
  const fitting = TEMPLATES.filter(
    (template) =>
      template.length === segments.length && template.every((part, i) => part === '*' || part === segments[i]),
  );
  if (fitting.length === 0) return undefined;
  return segments.map((_, i) => fitting.every((template) => template[i] !== '*'));
}

function plural(n: number): string {
  return `{${n} param${n === 1 ? '' : 's'}}`;
}

/** `url` (relative or absolute) as a loggable path: route literals kept, values and the query redacted. */
export function redactPath(url: string, params?: Record<string, unknown>): string {
  const [rawPath, query = ''] = url.replace(/^[a-z]+:\/\/[^/]+/i, '').split('?', 2);
  const segments = rawPath.split('/').filter(Boolean);
  if (segments[0] === 'api' && segments[1] === 'v1.0') segments.splice(0, 2);
  const literal = literalPositions(segments);
  const kept = segments.map((segment, i) => {
    if (literal) return literal[i] ? segment : VALUE;
    return i === 0 && ROOTS.has(segment) ? segment : VALUE;
  });
  const count = new URLSearchParams(query).size + Object.keys(params ?? {}).length;
  return `/${kept.join('/')}${count ? `?${plural(count)}` : ''}`;
}

/** `[IIQ API] GET /tickets/{value}` */
export function logRequest(
  method: string | undefined,
  url: string | undefined,
  params?: Record<string, unknown>,
): void {
  console.error(`[IIQ API] ${(method ?? 'get').toUpperCase()} ${redactPath(url ?? '', params)}`);
}

/** `[IIQ API] Error 404` (the status text is server-controlled, so it is not logged). */
export function logResponseError(status: number): void {
  console.error(`[IIQ API] Error ${status}`);
}

/** `[IIQ API] No response (ECONNREFUSED)`: the axios error code only, never its message (it names the host). */
export function logNetworkError(code: string | undefined): void {
  console.error(`[IIQ API] No response (${code && /^[A-Z_]+$/.test(code) ? code : 'UNKNOWN'})`);
}

/** A request failed before it was sent (an interceptor or guard refused it). */
export function logRequestError(): void {
  console.error('[IIQ API] Request could not be sent');
}
