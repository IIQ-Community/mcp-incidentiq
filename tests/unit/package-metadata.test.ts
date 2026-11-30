/**
 * Package metadata guards (audit Spec D-2): what the package and its docs say about IncidentIQ, what the tarball
 * ships, who holds the copyright, and the MCP Registry server.json.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const read = (file: string): string => readFileSync(resolve(ROOT, file), 'utf8');
const TRACKED = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

/** The neutral description of IncidentIQ every user-facing surface uses. */
export const NEUTRAL_WORDING = 'IncidentIQ, a K-12 service management platform';

const CONTENT_ROOT_FILES = new Set([
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'SUPPORT.md',
  'CITATION.cff',
  'package.json',
  'server.json',
]);

/** User-facing and shipped files the marketing-claim guard reads. This test file is not one of them. */
export function contentSet(tracked: string[]): string[] {
  return tracked.filter(
    (file) =>
      CONTENT_ROOT_FILES.has(file) ||
      (file.startsWith('docs/') && !file.startsWith('docs/plans/') && file.endsWith('.md')) ||
      (file.startsWith('src/') && file.endsWith('.ts')),
  );
}

/** "#1" not followed by a letter or digit (so hex colours pass), "2000+", or "over 2000 (school) districts". */
export const CLAIM_PATTERN = /#1(?![0-9A-Za-z])|\b2000\+|\bover 2000 (school )?districts/i;

/** Every `file:line` in `files` whose text makes a ranking or district-count claim. */
export function claimLines(files: Record<string, string>): string[] {
  return Object.entries(files).flatMap(([file, text]) =>
    text.split('\n').flatMap((line, index) => (CLAIM_PATTERN.test(line) ? [`${file}:${index + 1}`] : [])),
  );
}

describe('marketing claims', () => {
  const files = Object.fromEntries(contentSet(TRACKED).map((file) => [file, read(file)]));

  it('reads the user-facing files and not this test', () => {
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(['README.md', 'AGENTS.md', 'package.json', 'src/index.ts']),
    );
    expect(Object.keys(files)).not.toContain('tests/unit/package-metadata.test.ts');
  });

  it('no user-facing file claims a ranking or a district count', () => {
    expect(claimLines(files)).toEqual([]);
  });

  it('matches the claims but not hex colours', () => {
    expect(claimLines({ a: 'the #1 platform', b: 'used by 2000+ districts', c: 'over 2000 school districts' })).toEqual(
      ['a:1', 'b:1', 'c:1'],
    );
    expect(claimLines({ d: 'Deep Slate `#1F2233`', e: 'over 2000 ms', f: 'issue #12' })).toEqual([]);
  });

  it('describes IncidentIQ neutrally where the package presents itself', () => {
    const pkg = JSON.parse(read('package.json')) as { description: string };
    expect(pkg.description).toContain(NEUTRAL_WORDING);
    expect(read('src/index.ts')).toContain(`description: 'MCP server for ${NEUTRAL_WORDING}'`);
    expect(read('AGENTS.md')).toContain(NEUTRAL_WORDING);
    expect(read('README.md').split(NEUTRAL_WORDING).length - 1).toBeGreaterThanOrEqual(2);
  });
});
