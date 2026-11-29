/**
 * Server settings, read and validated once. This is the only module that reads the environment, so a
 * missing or invalid setting fails at startup with one message instead of surfacing on the first request.
 * Messages name the setting and never echo its value (it may be a key or a district host).
 */

export const SETTING_NAMES = [
  'IIQ_API_BASE_URL',
  'IIQ_API_KEY',
  'IIQ_API_TIMEOUT',
  'IIQ_TICKET_FILTER_MAX_PAGES',
  'IIQ_SITE_ID',
  'IIQ_PRODUCT_ID_TICKETS',
  'DEBUG_API',
] as const;

export type SettingName = (typeof SETTING_NAMES)[number];

export interface Settings {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  ticketFilterMaxPages: number;
  siteId?: string;
  productIdTickets?: string;
  debugApi: boolean;
}

/** A setting is missing or invalid; the message is safe to print. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const LOOPBACK = new Set(['localhost', '127.0.0.1']);
const API_PATHS = new Set(['/api/v1.0', '/api/v1.0/']);
/**
 * Characters allowed in a header setting: visible ASCII, space and Latin-1. Tab is valid in HTTP but is refused
 * here, so a tab-only value cannot trim to "unset" and silently drop the header (Codex review).
 */
const HEADER_UNSAFE = /[^\x20-\x7E\x80-\xFF]/;
const WHOLE_NUMBER = /^\d+$/;
/**
 * new URL() strips or normalises whitespace, control characters and backslashes, but axios sends the raw
 * string, so a value like "https://x/api/v1.0 " would be checked as one URL and requested as another.
 */
// oxlint-disable-next-line eslint/no-control-regex -- base-URL safety: rejects control characters axios would send raw
const URL_UNSAFE = /[\s\x00-\x1F\x7F\\]/;
/** new URL() also repairs "https:host" and "https:/host", which axios rejects (ERR_INVALID_URL) (Codex review). */
const URL_AUTHORITY = /^https?:\/\/[^/]/i;

function isApiUrl(value: string): boolean {
  if (URL_UNSAFE.test(value) || !URL_AUTHORITY.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK.has(url.hostname));
  const bare = !url.username && !url.password && !url.search && !url.hash && !/[?#]/.test(value);
  return secure && bare && API_PATHS.has(url.pathname);
}

function headerValue(name: SettingName, value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  // Unsafe characters first: a value of only "\r\n" must fail, not be treated as unset (Codex review).
  if (HEADER_UNSAFE.test(value)) throw new ConfigError(`${name} contains characters not allowed in an HTTP header`);
  if (value.trim() === '') return undefined;
  return value;
}

/**
 * An optional header setting: unset when absent, but a value that is set must be non-blank (plan settings table).
 * A blank IIQ_SITE_ID would otherwise drop the site selector without a word (Codex review).
 */
function optionalHeader(name: SettingName, value: string | undefined): string | undefined {
  const header = headerValue(name, value);
  if (value !== undefined && header === undefined) {
    throw new ConfigError(`${name} is set but blank: give it a value or remove it`);
  }
  return header;
}

function wholeNumber(value: string | undefined, fallback: number, min: number, max: number, message: string): number {
  if (value === undefined || value.trim() === '') return fallback;
  const n = WHOLE_NUMBER.test(value.trim()) ? Number(value.trim()) : Number.NaN;
  if (!(n >= min && n <= max)) throw new ConfigError(message);
  return n;
}

function debugOn(value: string | undefined): boolean {
  return value !== undefined && !['', '0', 'false'].includes(value.trim().toLowerCase());
}

/**
 * Validated settings from `env`. Explicit overrides (the client's constructor arguments) win over the
 * environment; an `undefined` override is ignored, so it never hides a configured value.
 */
export function loadSettings(
  overrides: { baseUrl?: string; apiKey?: string } = {},
  env: NodeJS.ProcessEnv = process.env,
): Settings {
  const read = (name: SettingName): string | undefined => env[name];

  const baseUrl = overrides.baseUrl ?? read('IIQ_API_BASE_URL');
  if (baseUrl === undefined || baseUrl.trim() === '') {
    throw new ConfigError('IIQ_API_BASE_URL is required (e.g. https://<district>.incidentiq.com/api/v1.0)');
  }
  if (!isApiUrl(baseUrl)) throw new ConfigError('IIQ_API_BASE_URL must use https and end in /api/v1.0');

  const apiKey = headerValue('IIQ_API_KEY', overrides.apiKey ?? read('IIQ_API_KEY'));
  if (!apiKey) throw new ConfigError('IncidentIQ API key is required: set IIQ_API_KEY');

  return {
    baseUrl,
    apiKey,
    timeoutMs: wholeNumber(
      read('IIQ_API_TIMEOUT'),
      30000,
      1000,
      120000,
      'IIQ_API_TIMEOUT must be a whole number of milliseconds between 1000 and 120000',
    ),
    ticketFilterMaxPages: wholeNumber(
      read('IIQ_TICKET_FILTER_MAX_PAGES'),
      5,
      1,
      50,
      'IIQ_TICKET_FILTER_MAX_PAGES must be a whole number between 1 and 50',
    ),
    siteId: optionalHeader('IIQ_SITE_ID', read('IIQ_SITE_ID')),
    productIdTickets: optionalHeader('IIQ_PRODUCT_ID_TICKETS', read('IIQ_PRODUCT_ID_TICKETS')),
    debugApi: debugOn(read('DEBUG_API')),
  };
}
