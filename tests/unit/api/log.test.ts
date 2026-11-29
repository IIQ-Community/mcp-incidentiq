import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { IncidentIQClient } from '../../../src/api/client';
import { redactPath, ROUTE_TEMPLATES } from '../../../src/api/log';
import { server } from '../../mocks/server';

const BASE = 'https://test.incidentiq.com/api/v1.0';
const KEY = 'test-api-key-sentinel-token';
const GUID = '0b3c9a2e-1f4d-4a6b-9c8e-7d5f3a1b2c4d';
const STUDENT = 'Zebulon Quixote-Student';

describe('redactPath', () => {
  // Every value position of every route, filled with every route word, prints {value} there (Codex review).
  it('never prints a caller value, even one equal to a route word', () => {
    const templates = ROUTE_TEMPLATES.map((t) => t.split('/').filter(Boolean));
    const words = [...new Set(templates.flat().filter((part) => part !== '*'))];
    for (const template of templates) {
      template.forEach((part, i) => {
        if (part !== '*') return;
        for (const word of words) {
          const path = `/${template.map((p, j) => (j === i ? word : p === '*' ? 'x' : p)).join('/')}`;
          expect(redactPath(path).split('/').filter(Boolean)[i], path).toBe('{value}');
        }
      });
    }
  });

  it.each([
    // /tickets/statuses also fits /tickets/{id}, so the segment could be a caller value: redacted.
    ['/tickets/statuses', '/tickets/{value}'],
    // Codex review: a lookup value equal to a route word must not be printed via an overlapping template.
    ['/assets/assettag/activities', '/assets/{value}/{value}'],
    ['/assets/serial/activities', '/assets/{value}/{value}'],
    [`/tickets/${GUID}`, '/tickets/{value}'],
    [`/tickets/${GUID}/mark-urgent`, '/tickets/{value}/mark-urgent'],
    ['/assets/assettag/chromebook-12', '/assets/assettag/{value}'],
    // A caller value that equals a route word is still a value at that position.
    ['/assets/assettag/tickets', '/assets/assettag/{value}'],
    ['/assets/assettag/services', '/assets/assettag/{value}'],
    ['/users/search/smith', '/users/search/{value}'],
    ['/users/search/statuses', '/users/search/{value}'],
    [`/assets/storageunit/${GUID}/x`, '/assets/storageunit/{value}/{value}'],
    ['/tickets?$p=0&$s=20', '/tickets?{2 params}'],
    ['/users/search/smith?$p=0', '/users/search/{value}?{1 param}'],
    [`${BASE}/tickets/${GUID}`, '/tickets/{value}'],
    // A path no template matches keeps only its first segment when that is a known route root.
    ['/tickets/smith/jones/extra', '/tickets/{value}/{value}/{value}'],
    ['/smith/jones', '/{value}/{value}'],
    ['', '/'],
  ])('%s -> %s', (url, expected) => {
    expect(redactPath(url)).toBe(expected);
  });

  it('counts axios params with the query', () => {
    expect(redactPath('/users/search/smith', { $p: 0, $s: 20 })).toBe('/users/search/{value}?{2 params}');
  });

  it('covers every request path literal in src/', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith('.ts')) files.push(path);
      }
    };
    walk('src');
    const literal = /[`'"](\/(?:[A-Za-z0-9._-]+|\$\{[^}]+\})(?:\/(?:[A-Za-z0-9._-]+|\$\{[^}]+\}))*\/?)[`'"]/g;
    const found = new Set<string>();
    for (const file of files.filter((f) => !f.endsWith('log.ts'))) {
      for (const match of readFileSync(file, 'utf8').matchAll(literal)) {
        found.add(match[1].replace(/\$\{[^}]+\}/g, '*'));
      }
    }
    // The base path and the refused /services root are not request paths.
    const missing = [...found]
      .filter((t) => !['/api/v1.0', '/api/v1.0/', '/services'].includes(t))
      .filter((t) => !ROUTE_TEMPLATES.includes(t));
    expect(missing).toEqual([]);
  });
});

describe('client logging', () => {
  const errors = () =>
    (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => c.map(String).join(' '));
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  beforeEach(() => {
    (console.error as unknown as ReturnType<typeof vi.fn>).mockClear();
    logSpy = vi.spyOn(console, 'log');
    process.env.DEBUG_API = '1';
  });
  afterEach(() => {
    delete process.env.DEBUG_API;
    logSpy.mockRestore();
    server.resetHandlers();
  });
  afterAll(() => server.close());

  function assertClean(lines: string[]) {
    const text = lines.join('\n');
    for (const secret of [KEY, STUDENT, 'test.incidentiq.com', GUID, 'chromebook-12', 'smith', '$p', 'Bearer']) {
      expect(text, secret).not.toContain(secret);
    }
  }

  it('logs DEBUG_API requests to stderr with values redacted, never to stdout', async () => {
    server.use(http.all(`${BASE}/*`, () => HttpResponse.json({ Items: [], ItemCount: 0 })));
    const client = new IncidentIQClient(BASE, KEY);
    await client.request({ method: 'GET', url: `/tickets/${GUID}` });
    await client.request({ method: 'GET', url: '/assets/assettag/chromebook-12' });
    await client.request({ method: 'GET', url: '/users/search/smith', params: { $p: 0 } });
    await client.request({ method: 'GET', url: '/assets/assettag/tickets' });
    expect(errors()).toEqual([
      '[IIQ API] GET /tickets/{value}',
      '[IIQ API] GET /assets/assettag/{value}',
      '[IIQ API] GET /users/search/{value}?{1 param}',
      '[IIQ API] GET /assets/assettag/{value}',
    ]);
    expect(logSpy).not.toHaveBeenCalled();
    assertClean(errors());
  });

  it('logs nothing for requests when DEBUG_API is off', async () => {
    delete process.env.DEBUG_API;
    server.use(http.all(`${BASE}/*`, () => HttpResponse.json({ Items: [] })));
    await new IncidentIQClient(BASE, KEY).request({ method: 'GET', url: '/tickets/statuses' });
    expect(errors()).toEqual([]);
  });

  it.each([404, 500])('logs a %s response by status only, never its body or status text', async (status) => {
    server.use(
      http.all(`${BASE}/*`, () =>
        HttpResponse.json(
          { Message: `Record for ${STUDENT}`, Student: STUDENT },
          { status, statusText: `Bad ${STUDENT}` },
        ),
      ),
    );
    const client = new IncidentIQClient(BASE, KEY);
    await expect(client.request({ method: 'GET', url: `/users/${GUID}` })).rejects.toBeDefined();
    expect(errors()).toEqual(['[IIQ API] GET /users/{value}', `[IIQ API] Error ${status}`]);
    assertClean(errors());
  });

  it('logs a network error by code only, never the host or message', async () => {
    server.use(http.all(`${BASE}/*`, () => HttpResponse.error()));
    const client = new IncidentIQClient(BASE, KEY);
    await expect(client.request({ method: 'GET', url: '/users/search/smith' })).rejects.toBeDefined();
    const lines = errors();
    expect(lines[0]).toBe('[IIQ API] GET /users/search/{value}');
    expect(lines[1]).toMatch(/^\[IIQ API\] No response \([A-Z_]+\)$/);
    expect(lines).toHaveLength(2);
    assertClean(lines);
  });
});
