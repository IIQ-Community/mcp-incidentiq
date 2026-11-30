/**
 * Package metadata guards (audit Spec D-2): what the package and its docs say about IncidentIQ, what the tarball
 * ships, who holds the copyright, and the MCP Registry server.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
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

/** The files `npm pack` would publish for `pkg` with the given dist files, without running scripts. */
function packedFiles(pkg: Record<string, unknown>, distFiles: string[]): string[] {
  const dir = mkdtempSync(join(tmpdir(), 'pack-fixture-'));
  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg));
    for (const file of ['README.md', 'LICENSE', 'CHANGELOG.md', ...distFiles]) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), 'x');
    }
    const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        ...process.env,
        npm_config_loglevel: 'silent',
        npm_config_update_notifier: 'false',
        npm_config_fund: 'false',
        npm_config_audit: 'false',
        npm_config_offline: 'true',
      },
    });
    const parsed = JSON.parse(out) as unknown;
    // npm <= 11 prints an array of results; npm 12 prints an object keyed by package name.
    const result = (Array.isArray(parsed) ? parsed[0] : Object.values(parsed as object)[0]) as {
      files: { path: string }[];
    };
    return result.files.map((file) => file.path).sort();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('published tarball', () => {
  const pkg = JSON.parse(read('package.json')) as { name: string; version: string; files: string[]; homepage: string };

  it('ships the built JavaScript and declarations but no source maps', () => {
    const files = packedFiles({ name: pkg.name, version: pkg.version, files: pkg.files }, [
      'dist/a.js',
      'dist/a.js.map',
      'dist/a.d.ts',
      'dist/a.d.ts.map',
      'dist/sub/b.js.map',
    ]);
    expect(files).toEqual(['CHANGELOG.md', 'LICENSE', 'README.md', 'dist/a.d.ts', 'dist/a.js', 'package.json']);
  }, 30_000);

  it('keeps the reviewed homepage', () => {
    expect(pkg.homepage).toBe('https://github.com/IIQ-Community/mcp-incidentiq#readme');
  });
});

/** The copyright holder each licensing file names. */
export function copyrightHolders(license: string, packageJson: string, citation: string): Record<string, string> {
  const authors = citation.slice(citation.indexOf('\nauthors:'));
  return {
    LICENSE: /^Copyright \(c\) \d{4} (.+)$/m.exec(license)?.[1] ?? '<no copyright line>',
    'package.json author': (JSON.parse(packageJson) as { author?: string }).author ?? '<no author>',
    'CITATION.cff authors[0].name': /^\s*- name: "?([^"\n]+)"?$/m.exec(authors)?.[1] ?? '<no first author name>',
  };
}

describe('copyright holder', () => {
  it('LICENSE, package.json and CITATION.cff name the same holder', () => {
    const holders = copyrightHolders(read('LICENSE'), read('package.json'), read('CITATION.cff'));
    expect(holders).toEqual({
      LICENSE: 'IIQ Community Contributors',
      'package.json author': 'IIQ Community Contributors',
      'CITATION.cff authors[0].name': 'IIQ Community Contributors',
    });
  });
});
