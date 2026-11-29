import { describe, expect, it } from 'vitest';
import { ConfigError, loadSettings, SETTING_NAMES } from '../../src/config';

const URL_OK = 'https://district.incidentiq.com/api/v1.0';
const KEY = 'secret-key-value';
const base = { IIQ_API_BASE_URL: URL_OK, IIQ_API_KEY: KEY };

/** loadSettings for an env, returning the ConfigError message (or undefined when it loads). */
function failure(env: NodeJS.ProcessEnv, overrides = {}): string | undefined {
  try {
    loadSettings(overrides, env);
    return undefined;
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as Error).message;
  }
}

describe('loadSettings', () => {
  it('names exactly the 7 settings the server reads', () => {
    expect([...SETTING_NAMES].sort()).toEqual([
      'DEBUG_API',
      'IIQ_API_BASE_URL',
      'IIQ_API_KEY',
      'IIQ_API_TIMEOUT',
      'IIQ_PRODUCT_ID_TICKETS',
      'IIQ_SITE_ID',
      'IIQ_TICKET_FILTER_MAX_PAGES',
    ]);
  });

  it('applies defaults when only the URL and key are set', () => {
    expect(loadSettings({}, base)).toEqual({
      baseUrl: URL_OK,
      apiKey: KEY,
      timeoutMs: 30000,
      ticketFilterMaxPages: 5,
      siteId: undefined,
      productIdTickets: undefined,
      debugApi: false,
    });
  });

  it('reads every optional setting', () => {
    const settings = loadSettings(
      {},
      {
        ...base,
        IIQ_API_TIMEOUT: '5000',
        IIQ_TICKET_FILTER_MAX_PAGES: '50',
        IIQ_SITE_ID: 'site-1',
        IIQ_PRODUCT_ID_TICKETS: 'product-1',
        DEBUG_API: '1',
      },
    );
    expect(settings).toMatchObject({
      timeoutMs: 5000,
      ticketFilterMaxPages: 50,
      siteId: 'site-1',
      productIdTickets: 'product-1',
      debugApi: true,
    });
  });

  it.each([
    ['', false],
    ['0', false],
    ['false', false],
    ['FALSE', false],
    ['1', true],
    ['yes', true],
  ])('DEBUG_API=%j is %s', (value, on) => {
    expect(loadSettings({}, { ...base, DEBUG_API: value }).debugApi).toBe(on);
  });

  it('accepts a trailing slash and loopback http', () => {
    expect(loadSettings({}, { ...base, IIQ_API_BASE_URL: `${URL_OK}/` }).baseUrl).toBe(`${URL_OK}/`);
    expect(failure({ ...base, IIQ_API_BASE_URL: 'http://127.0.0.1:4010/api/v1.0' })).toBeUndefined();
    expect(failure({ ...base, IIQ_API_BASE_URL: 'http://localhost/api/v1.0' })).toBeUndefined();
  });

  it('prefers explicit overrides and ignores undefined ones', () => {
    const other = 'https://other.incidentiq.com/api/v1.0';
    expect(loadSettings({ baseUrl: other, apiKey: 'k2' }, base)).toMatchObject({ baseUrl: other, apiKey: 'k2' });
    expect(loadSettings({ baseUrl: undefined, apiKey: undefined }, base)).toMatchObject({
      baseUrl: URL_OK,
      apiKey: KEY,
    });
  });

  it('requires the base URL', () => {
    expect(failure({ IIQ_API_KEY: KEY })).toBe(
      'IIQ_API_BASE_URL is required (e.g. https://<district>.incidentiq.com/api/v1.0)',
    );
    expect(failure({ IIQ_API_KEY: KEY, IIQ_API_BASE_URL: '  ' })).toMatch(/^IIQ_API_BASE_URL is required/);
  });

  it.each([
    'http://district.incidentiq.com/api/v1.0',
    'https://district.incidentiq.com',
    'https://district.incidentiq.com/services',
    'https://district.incidentiq.com/%73ervices',
    'https://district.incidentiq.com/api/v2.0',
    'https://user:pass@district.incidentiq.com/api/v1.0',
    'https://district.incidentiq.com/api/v1.0?x=1',
    'https://district.incidentiq.com/api/v1.0#frag',
    'not a url',
    // Codex review: new URL() would strip these, but axios sends the raw string (e.g. /api/v1.0%20/...).
    'https://district.incidentiq.com/api/v1.0 ',
    ' https://district.incidentiq.com/api/v1.0',
    'https://district.incidentiq.com/api/v1.0\n',
    'https://district.incident\tiq.com/api/v1.0',
    'https://district.incidentiq.com\\api/v1.0',
    // Codex review: new URL() repairs a missing "//", but axios rejects the raw string (ERR_INVALID_URL).
    'https:district.incidentiq.com/api/v1.0',
    'https:/district.incidentiq.com/api/v1.0',
    'http:127.0.0.1:4010/api/v1.0',
  ])('rejects base URL %j without echoing it', (url) => {
    const message = failure({ ...base, IIQ_API_BASE_URL: url });
    expect(message).toBe('IIQ_API_BASE_URL must use https and end in /api/v1.0');
  });

  it('requires a header-safe key', () => {
    expect(failure({ IIQ_API_BASE_URL: URL_OK })).toBe('IncidentIQ API key is required: set IIQ_API_KEY');
    expect(failure({ ...base, IIQ_API_KEY: ' ' })).toMatch(/API key is required/);
    expect(failure({ ...base, IIQ_API_KEY: `${KEY}\nX-Injected: 1` })).toBe(
      'IIQ_API_KEY contains characters not allowed in an HTTP header',
    );
  });

  it.each(['IIQ_SITE_ID', 'IIQ_PRODUCT_ID_TICKETS'])('rejects %s with a control character', (name) => {
    expect(failure({ ...base, [name]: 'abc\r\ndef' })).toBe(
      `${name} contains characters not allowed in an HTTP header`,
    );
    // Codex review: a value of only control characters fails too, instead of silently counting as unset.
    for (const value of ['\n', '\r\n', '\t', 'abc\tdef']) {
      expect(failure({ ...base, [name]: value })).toBe(`${name} contains characters not allowed in an HTTP header`);
    }
  });

  it.each(['abc', '999', '120001', '1.5', '-1', 'Infinity'])('rejects IIQ_API_TIMEOUT=%s', (value) => {
    expect(failure({ ...base, IIQ_API_TIMEOUT: value })).toBe(
      'IIQ_API_TIMEOUT must be a whole number of milliseconds between 1000 and 120000',
    );
  });

  it.each(['0', '51', '500', 'abc', '2.5'])('rejects IIQ_TICKET_FILTER_MAX_PAGES=%s', (value) => {
    expect(failure({ ...base, IIQ_TICKET_FILTER_MAX_PAGES: value })).toBe(
      'IIQ_TICKET_FILTER_MAX_PAGES must be a whole number between 1 and 50',
    );
  });

  it('treats empty numeric settings as unset', () => {
    expect(loadSettings({}, { ...base, IIQ_API_TIMEOUT: '', IIQ_TICKET_FILTER_MAX_PAGES: '' })).toMatchObject({
      timeoutMs: 30000,
      ticketFilterMaxPages: 5,
      siteId: undefined,
    });
  });

  // Plan settings table: a header setting that is set must be non-blank, or the selector is silently dropped.
  it.each(['IIQ_SITE_ID', 'IIQ_PRODUCT_ID_TICKETS'])('rejects %s set but blank', (name) => {
    for (const value of ['', '   ']) {
      expect(failure({ ...base, [name]: value })).toBe(`${name} is set but blank: give it a value or remove it`);
    }
  });

  it('never puts the key or URL into a message', () => {
    for (const env of [
      { ...base, IIQ_API_KEY: `${KEY}\n` },
      { ...base, IIQ_API_BASE_URL: 'http://district.incidentiq.com/api/v1.0' },
      { ...base, IIQ_API_TIMEOUT: 'abc' },
    ]) {
      const message = failure(env)!;
      expect(message).not.toContain(KEY);
      expect(message).not.toContain('district.incidentiq.com');
    }
  });
});
