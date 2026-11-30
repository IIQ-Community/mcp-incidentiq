/**
 * Package metadata guards (audit Spec D-2): what the package and its docs say about IncidentIQ, what the tarball
 * ships, who holds the copyright, and the MCP Registry server.json.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { SETTING_NAMES } from '../../src/config';

const ROOT = resolve(__dirname, '../..');
const read = (file: string): string => readFileSync(resolve(ROOT, file), 'utf8');
/** Paths from `git ls-files -z`: NUL-separated and never quoted, so non-ASCII names arrive as written. */
export const parseLsFiles = (output: string): string[] => output.split('\0').filter(Boolean);
const TRACKED = parseLsFiles(execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }));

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

/**
 * "#1" not followed by a letter or digit (so hex colours pass), "2000+" or "2,000+", or "over 2000 (school) districts".
 * A bare "#1" issue reference also matches; that is deliberate, since docs can name issue numbers another way.
 */
export const CLAIM_PATTERN = /#1(?![0-9A-Za-z])|\b2,?000\+|\bover 2,?000 (school )?districts/i;

/** Every `file:line` in `files` whose text makes a ranking or district-count claim. */
export function claimLines(files: Record<string, string>): string[] {
  return Object.entries(files).flatMap(([file, text]) =>
    text.split('\n').flatMap((line, index) => (CLAIM_PATTERN.test(line) ? [`${file}:${index + 1}`] : [])),
  );
}

describe('marketing claims', () => {
  const files = Object.fromEntries(contentSet(TRACKED).map((file) => [file, read(file)]));

  it('keeps non-ASCII tracked paths intact, so they are scanned', () => {
    expect(contentSet(parseLsFiles('src/\u00e9cole.ts\0docs/caf\u00e9.md\0README.md\0'))).toEqual([
      'src/\u00e9cole.ts',
      'docs/caf\u00e9.md',
      'README.md',
    ]);
  });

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
    expect(
      claimLines({
        a: 'the #1 platform',
        b: 'used by 2000+ districts',
        c: 'over 2000 school districts',
        g: 'used by 2,000+ districts',
        h: 'over 2,000 districts',
      }),
    ).toEqual(['a:1', 'b:1', 'c:1', 'g:1', 'h:1']);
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
      // A synchronous call ignores the test timeout, so npm gets its own deadline.
      timeout: 25_000,
      killSignal: 'SIGKILL',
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

/** LICENSE's copyright line, or a marker when it has none or more than one. */
function licenseCopyright(license: string): string {
  const lines = license.split('\n').filter((line) => /^\s*Copyright\b/i.test(line));
  return lines.length === 1 ? lines[0] : `<${lines.length} copyright lines>`;
}

/** The `name` of CITATION.cff's first `authors` item, read as YAML, or a marker when it has none. */
function firstCitationAuthor(citation: string): string {
  const authors = (load(citation) as { authors?: unknown } | null)?.authors;
  if (!Array.isArray(authors)) return '<authors is not a list>';
  const name = (authors[0] as { name?: unknown } | undefined)?.name;
  return typeof name === 'string' ? name : '<first author has no name>';
}

/** The copyright holder each licensing file names. */
export function copyrightHolders(license: string, packageJson: string, citation: string): Record<string, string> {
  const copyright = licenseCopyright(license);
  return {
    LICENSE: /^Copyright \(c\) 2025 (.+)$/.exec(copyright)?.[1] ?? copyright,
    'package.json author': (JSON.parse(packageJson) as { author?: string }).author ?? '<no author>',
    'CITATION.cff authors[0].name': firstCitationAuthor(citation),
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

  it('reports a second holder, a different year and a nameless first author', () => {
    const pkg = read('package.json');
    const citation = read('CITATION.cff');
    const twoLines = `${read('LICENSE')}\nCopyright (c) 2026 Someone Else\n`;
    expect(copyrightHolders(twoLines, pkg, citation).LICENSE).toBe('<2 copyright lines>');
    const otherYear = read('LICENSE').replace('Copyright (c) 2025', 'Copyright (c) 2024');
    expect(copyrightHolders(otherYear, pkg, citation).LICENSE).toBe('Copyright (c) 2024 IIQ Community Contributors');
    const nameless = citation.replace('authors:\n', 'authors:\n  - family-names: "Other"\n');
    expect(copyrightHolders(read('LICENSE'), pkg, nameless)['CITATION.cff authors[0].name']).toBe(
      '<first author has no name>',
    );
    const bareDash = citation.replace('authors:\n', 'authors:\n  -\n    family-names: "Other"\n');
    expect(copyrightHolders(read('LICENSE'), pkg, bareDash)['CITATION.cff authors[0].name']).toBe(
      '<first author has no name>',
    );
    const bareDashNamed = citation.replace(
      '  - name: "IIQ Community Contributors"',
      '  -\n    name: "IIQ Community Contributors"',
    );
    expect(copyrightHolders(read('LICENSE'), pkg, bareDashNamed)['CITATION.cff authors[0].name']).toBe(
      'IIQ Community Contributors',
    );
    const nameInScalar = citation.replace(
      'authors:\n',
      'authors:\n  - family-names: "Other"\n    affiliation: |\n      name: IIQ Community Contributors\n',
    );
    expect(copyrightHolders(read('LICENSE'), pkg, nameInScalar)['CITATION.cff authors[0].name']).toBe(
      '<first author has no name>',
    );
    const mapping = citation.replace(
      /^authors:\n(?:  .*\n)+/m,
      'authors:\n  0:\n    name: "IIQ Community Contributors"\n',
    );
    expect(copyrightHolders(read('LICENSE'), pkg, mapping)['CITATION.cff authors[0].name']).toBe(
      '<authors is not a list>',
    );
    const commented = citation.replace(
      '  - name: "IIQ Community Contributors"',
      '  -\n  # the community entry\n    name: "IIQ Community Contributors"',
    );
    expect(copyrightHolders(read('LICENSE'), pkg, commented)['CITATION.cff authors[0].name']).toBe(
      'IIQ Community Contributors',
    );
  });
});

interface RegistryEnv {
  name: string;
  description: string;
  isRequired?: boolean;
  isSecret?: boolean;
  default?: string;
}
interface RegistryServer {
  $schema: string;
  name: string;
  description: string;
  version: string;
  packages: {
    registryType: string;
    registryBaseUrl: string;
    identifier: string;
    version: string;
    transport: { type: string };
    environmentVariables: RegistryEnv[];
  }[];
}

/** Every MCP Registry rule server.json breaks, given package.json and the settings the server reads. */
export function registryProblems(
  server: RegistryServer,
  pkg: { name: string; version: string; mcpName?: string },
  settings: readonly string[],
): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, problem: string): void => {
    if (!ok) problems.push(problem);
  };
  check(
    server.$schema === 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    `$schema is ${server.$schema}`,
  );
  check(server.name === 'io.github.IIQ-Community/mcp-incidentiq', `name is ${server.name}`);
  check(pkg.mcpName === server.name, `package.json mcpName ${pkg.mcpName} differs from server.json name`);
  check(server.description.length <= 100, `description is ${server.description.length} characters`);
  check(server.description.includes(NEUTRAL_WORDING), 'description lacks the neutral wording');
  check(server.version === pkg.version, `version ${server.version} differs from package.json ${pkg.version}`);
  check(server.packages.length === 1, `${server.packages.length} packages, expected 1`);
  const [entry] = server.packages;
  if (!entry) return problems;
  check(entry.registryType === 'npm', `registryType is ${entry.registryType}`);
  check(entry.registryBaseUrl === 'https://registry.npmjs.org', `registryBaseUrl is ${entry.registryBaseUrl}`);
  check(entry.identifier === pkg.name, `identifier ${entry.identifier} differs from package.json name`);
  check(entry.version === pkg.version, `package version ${entry.version} differs from package.json ${pkg.version}`);
  check(JSON.stringify(entry.transport) === '{"type":"stdio"}', `transport is ${JSON.stringify(entry.transport)}`);
  const env = entry.environmentVariables;
  check(
    JSON.stringify(env.map((variable) => variable.name)) === JSON.stringify(settings),
    'environmentVariables names differ from SETTING_NAMES',
  );
  for (const variable of env) {
    check(variable.description.trim().length > 0, `${variable.name} has no description`);
    const required = variable.name === 'IIQ_API_BASE_URL' || variable.name === 'IIQ_API_KEY';
    check((variable.isRequired ?? false) === required, `${variable.name} isRequired should be ${required}`);
    check((variable.isSecret ?? false) === (variable.name === 'IIQ_API_KEY'), `${variable.name} isSecret is wrong`);
  }
  return problems;
}

describe('MCP Registry server.json', () => {
  const server = JSON.parse(read('server.json')) as RegistryServer;
  const pkg = JSON.parse(read('package.json')) as { name: string; version: string; mcpName?: string };

  it('follows the registry rules and matches package.json and the settings', () => {
    expect(registryProblems(server, pkg, SETTING_NAMES)).toEqual([]);
  });

  it('reports each broken rule', () => {
    const clone = (): RegistryServer => JSON.parse(JSON.stringify(server)) as RegistryServer;
    const bumped = clone();
    bumped.version = '9.9.9';
    expect(registryProblems(bumped, pkg, SETTING_NAMES)).toEqual([
      `version 9.9.9 differs from package.json ${pkg.version}`,
    ]);
    const dropped = clone();
    dropped.packages[0].environmentVariables.pop();
    expect(registryProblems(dropped, pkg, SETTING_NAMES)).toContain(
      'environmentVariables names differ from SETTING_NAMES',
    );
    expect(registryProblems(server, pkg, [...SETTING_NAMES, 'IIQ_X'])).toContain(
      'environmentVariables names differ from SETTING_NAMES',
    );
    const notSecret = clone();
    const key = notSecret.packages[0].environmentVariables.find((variable) => variable.name === 'IIQ_API_KEY');
    if (key) key.isSecret = false;
    expect(registryProblems(notSecret, pkg, SETTING_NAMES)).toEqual(['IIQ_API_KEY isSecret is wrong']);
    const long = clone();
    long.description = long.description.padEnd(101, '.');
    expect(registryProblems(long, pkg, SETTING_NAMES)).toEqual(['description is 101 characters']);
  });
});
