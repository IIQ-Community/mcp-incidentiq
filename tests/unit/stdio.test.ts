/**
 * The built server over real stdio (criteria 1, 2d, 5): stdout carries only JSON-RPC, a bad setting exits 1
 * with one safe line, and DEBUG_API logs go to stderr. Every spawn runs from an empty temp cwd with an explicit
 * env, so a developer's repo-root .env is never loaded.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const ENTRY = join(ROOT, 'dist', 'index.js');
const KEY = 'stdio-test-key-sentinel';
const HOST = 'district-sentinel.incidentiq.com';
const GUID = '0b3c9a2e-1f4d-4a6b-9c8e-7d5f3a1b2c4d';

let cwd: string;

beforeAll(() => {
  execFileSync(process.execPath, [join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc')], {
    cwd: ROOT,
    stdio: 'pipe',
  });
  cwd = mkdtempSync(join(tmpdir(), 'mcp-iiq-stdio-'));
}, 120_000);

afterAll(() => rmSync(cwd, { recursive: true, force: true }));

interface Run {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Starts the server, writes `input` lines to stdin, and collects output until it exits or `untilLines` replies arrive. */
function run(env: Record<string, string>, input: object[] = [], untilLines = 0): Promise<Run> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [ENTRY], { cwd, env: { PATH: process.env.PATH ?? '', ...env } });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      fail(new Error(`timeout; stderr: ${stderr}`));
    }, 15_000);
    const finish = (code: number | null) => {
      clearTimeout(timer);
      done({ code, stdout, stderr });
    };
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      if (untilLines && stdout.split('\n').filter(Boolean).length >= untilLines) child.kill();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('exit', (code) => finish(code));
    child.on('error', fail);
    for (const message of input) child.stdin.write(`${JSON.stringify(message)}\n`);
  });
}

const GOOD = { IIQ_API_BASE_URL: `https://${HOST}/api/v1.0`, IIQ_API_KEY: KEY };

describe('startup with a bad setting', () => {
  it.each([
    ['missing base URL', { IIQ_API_KEY: KEY }],
    ['non-https base URL', { ...GOOD, IIQ_API_BASE_URL: `http://${HOST}/api/v1.0` }],
    ['wrong base path', { ...GOOD, IIQ_API_BASE_URL: `https://${HOST}/services` }],
    ['base URL without "//"', { ...GOOD, IIQ_API_BASE_URL: `https:${HOST}/api/v1.0` }],
    ['missing key', { IIQ_API_BASE_URL: GOOD.IIQ_API_BASE_URL }],
    ['key with a newline', { ...GOOD, IIQ_API_KEY: `${KEY}\nX: 1` }],
    ['site ID with a newline', { ...GOOD, IIQ_SITE_ID: 'site\r\n1' }],
    ['non-numeric timeout', { ...GOOD, IIQ_API_TIMEOUT: 'abc' }],
    ['page cap out of range', { ...GOOD, IIQ_TICKET_FILTER_MAX_PAGES: '500' }],
  ])('%s exits 1 with one safe stderr line', { timeout: 20_000 }, async (_label, env) => {
    const result = await run(env);
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    const lines = result.stderr.split('\n').filter(Boolean);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Error: /);
    expect(result.stderr).not.toMatch(/^\s+at /m);
    expect(result.stderr).not.toContain(KEY);
    expect(result.stderr).not.toContain(HOST);
  });
});

describe('stdio protocol', () => {
  let stub: Server;
  let requests = 0;
  let base: string;

  beforeAll(async () => {
    stub = createServer((_req, res) => {
      requests++;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ Items: [], ItemCount: 0 }));
    });
    await new Promise<void>((ok) => stub.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${(stub.address() as AddressInfo).port}/api/v1.0`;
  });
  afterAll(() => new Promise<void>((ok) => stub.close(() => ok())));

  it('writes only JSON-RPC to stdout and DEBUG_API lines to stderr', { timeout: 20_000 }, async () => {
    // DOTENV_CONFIG_DEBUG: dotenv's debug lines go to stdout unless the server turns them off (Codex review).
    const result = await run(
      { IIQ_API_BASE_URL: base, IIQ_API_KEY: KEY, DEBUG_API: '1', DOTENV_CONFIG_DEBUG: 'true' },
      [
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'stdio-test', version: '1' } },
        },
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        { jsonrpc: '2.0', id: 2, method: 'tools/list' },
        { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'ticket_get_statuses', arguments: {} } },
        // Spec A (C2): an invalid write call is refused by the built server before any request.
        {
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: { name: 'ticket_set_urgency', arguments: { ticketId: GUID, isUrgent: 'false' } },
        },
      ],
      4,
    );
    const lines = result.stdout.split('\n').filter(Boolean);
    expect(lines).toHaveLength(4);
    // Replies can arrive out of order: the refused call needs no request, so match them by id.
    const byId = new Map(lines.map((line) => JSON.parse(line)).map((reply) => [reply.id, reply]));
    expect(byId.get(2).result.tools.length).toBe(109);
    const refused = byId.get(4).result;
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toBe('Error: Invalid arguments for ticket_set_urgency: isUrgent must be boolean');
    for (const line of lines) expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    expect(requests).toBe(1);
    expect(result.stderr).toContain('[IIQ API] GET /tickets/{value}');
    expect(result.stderr).not.toContain(KEY);
  });
});
