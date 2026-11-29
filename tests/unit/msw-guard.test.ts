/**
 * msw 3 renamed its unhandled-request option to `onUnhandledFrame` and defaults it to 'warn', so a test server that
 * passes the old name (or nothing) lets an unmocked request reach the network. Every test server must refuse it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import axios from 'axios';
import { setupServer } from 'msw/node';
import { describe, expect, it } from 'vitest';

const TESTS = resolve(__dirname, '..');
const OLD_OPTION = 'onUnhandled' + 'Request';

function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return testFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

describe('msw unhandled-request guard', () => {
  it('every test server refuses unmocked requests', () => {
    const offenders: string[] = [];
    for (const file of testFiles(TESTS)) {
      const source = readFileSync(file, 'utf8');
      if (source.includes(OLD_OPTION)) offenders.push(`${file}: uses ${OLD_OPTION}`);
      for (const call of source.match(/server\.listen\([^)]*\)/g) ?? []) {
        if (!call.includes("onUnhandledFrame: 'error'")) offenders.push(`${file}: ${call}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("'error' refuses an unmocked request instead of sending it", async () => {
    const server = setupServer();
    server.listen({ onUnhandledFrame: 'error' });
    try {
      await expect(axios.get('http://127.0.0.1:9/msw-guard-probe')).rejects.toThrow(/onUnhandledFrame/);
    } finally {
      server.close();
    }
  });
});
