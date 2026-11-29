/**
 * Criterion 7: the settings a user can set are documented exactly once, in the same names the server reads.
 * src/config.ts is the only reader (SETTING_NAMES); .env.example and the README settings table must match it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SETTING_NAMES } from '../../src/config';

const ROOT = resolve(__dirname, '../..');
const read = (file: string) => readFileSync(resolve(ROOT, file), 'utf8');
const sorted = (names: Iterable<string>) => [...new Set(names)].sort();

describe('settings documentation', () => {
  it('.env.example lists exactly the settings the server reads (set or commented out)', () => {
    const keys = [...read('.env.example').matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]);
    expect(sorted(keys)).toEqual(sorted(SETTING_NAMES));
  });

  it('the README settings table lists exactly the settings the server reads, each with a rule', () => {
    const readme = read('README.md');
    const table = readme.slice(readme.indexOf('| Variable | Default | Rule |'));
    const lines = table.split('\n').slice(2);
    const rows = lines.slice(
      0,
      lines.findIndex((line) => !line.startsWith('|')),
    );
    const names = rows.map((row) => /^\|\s*`([A-Z0-9_]+)`/.exec(row)?.[1] ?? row);
    expect(sorted(names)).toEqual(sorted(SETTING_NAMES));
    for (const row of rows) expect(row.split('|').filter((cell) => cell.trim()).length, row).toBe(3);
  });

  it('no file documents a setting the server ignores', () => {
    for (const stale of ['IIQ_API_RETRY_COUNT', 'IIQ_DEFAULT_LOCATION_ID', 'IIQ_DEFAULT_PRIORITY', 'IIQ_DEBUG_MODE']) {
      expect(read('.env.example'), stale).not.toContain(stale);
      expect(read('README.md'), stale).not.toContain(stale);
    }
    expect(read('.env.example')).not.toContain('iiqstaging');
  });
});
