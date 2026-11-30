import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// CommonJS script under test (no "type": "module" in package.json).
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { syncReleaseVersion } = require('../../../scripts/sync-release-version.js');

describe('syncReleaseVersion', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-rel-'));
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({ name: 'demo', version: '0.0.0', scripts: { build: 'tsc' } }, null, 2) + '\n',
    );
    fs.writeFileSync(
      path.join(tmp, 'CITATION.cff'),
      'cff-version: 1.2.0\ntitle: "Demo"\nversion: 0.0.0\ndate-released: "2000-01-01"\nlicense: MIT\n',
    );
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('bumps package.json version, preserving 2-space indent and trailing newline', () => {
    syncReleaseVersion('1.2.3', { date: '2030-05-01', cwd: tmp });
    const raw = fs.readFileSync(path.join(tmp, 'package.json'), 'utf8');
    expect(JSON.parse(raw).version).toBe('1.2.3');
    expect(JSON.parse(raw).scripts.build).toBe('tsc'); // other fields untouched
    expect(raw.endsWith('\n')).toBe(true);
    expect(raw).toContain('  "version": "1.2.3"'); // 2-space indent preserved
  });

  it('bumps CITATION.cff version + date-released, leaving other lines intact', () => {
    syncReleaseVersion('1.2.3', { date: '2030-05-01', cwd: tmp });
    const cff = fs.readFileSync(path.join(tmp, 'CITATION.cff'), 'utf8');
    expect(cff).toMatch(/^version: 1\.2\.3$/m);
    expect(cff).toMatch(/^date-released: "2030-05-01"$/m);
    expect(cff).toMatch(/^license: MIT$/m); // unrelated line untouched
    expect(cff).toMatch(/^cff-version: 1\.2\.0$/m); // cff-version NOT touched by the version bump
  });

  it('defaults the date to today (YYYY-MM-DD) when no date is given', () => {
    syncReleaseVersion('2.0.0', { cwd: tmp });
    const cff = fs.readFileSync(path.join(tmp, 'CITATION.cff'), 'utf8');
    expect(cff).toMatch(/^date-released: "\d{4}-\d{2}-\d{2}"$/m);
  });

  it('bumps the hardcoded Server version literal in src/index.ts', () => {
    fs.mkdirSync(path.join(tmp, 'src'));
    fs.writeFileSync(
      path.join(tmp, 'src', 'index.ts'),
      "const server = new Server(\n  {\n    name: 'demo',\n    version: '0.0.0',\n  },\n);\n",
    );
    syncReleaseVersion('1.2.3', { date: '2030-05-01', cwd: tmp });
    const idx = fs.readFileSync(path.join(tmp, 'src', 'index.ts'), 'utf8');
    expect(idx).toMatch(/version: '1\.2\.3'/);
    expect(idx).not.toContain("'0.0.0'");
    expect(idx).toContain("name: 'demo'"); // unrelated line untouched
  });

  it('bumps package-lock.json root and packages[""] version', () => {
    fs.writeFileSync(
      path.join(tmp, 'package-lock.json'),
      JSON.stringify(
        { name: 'demo', version: '0.0.0', lockfileVersion: 3, packages: { '': { name: 'demo', version: '0.0.0' } } },
        null,
        2,
      ) + '\n',
    );
    syncReleaseVersion('1.2.3', { date: '2030-05-01', cwd: tmp });
    const lock = JSON.parse(fs.readFileSync(path.join(tmp, 'package-lock.json'), 'utf8'));
    expect(lock.version).toBe('1.2.3');
    expect(lock.packages[''].version).toBe('1.2.3');
  });

  it('leaves server.json absent when there is none', () => {
    syncReleaseVersion('1.2.3', { date: '2030-05-01', cwd: tmp });
    expect(fs.existsSync(path.join(tmp, 'server.json'))).toBe(false);
  });

  it("rewrites only the two version strings in the repository's own server.json", () => {
    const original = fs.readFileSync(path.join(__dirname, '../../../server.json'), 'utf8');
    const { version } = JSON.parse(original) as { version: string };
    fs.writeFileSync(path.join(tmp, 'server.json'), original);
    syncReleaseVersion('9.9.9', { date: '2030-05-01', cwd: tmp });
    const expected = original.split(`"version": "${version}"`).join('"version": "9.9.9"');
    expect(original.split(`"version": "${version}"`)).toHaveLength(3);
    expect(fs.readFileSync(path.join(tmp, 'server.json'), 'utf8')).toBe(expected);
  });

  it('bumps server.json version and every package version, keeping its format', () => {
    const server = {
      name: 'io.github.demo/demo',
      version: '0.0.0',
      packages: [
        { registryType: 'npm', identifier: 'demo', version: '0.0.0' },
        { registryType: 'oci', identifier: 'demo', version: '0.0.0' },
      ],
    };
    fs.writeFileSync(path.join(tmp, 'server.json'), JSON.stringify(server, null, 2) + '\n');
    syncReleaseVersion('9.9.9', { date: '2030-05-01', cwd: tmp });
    const raw = fs.readFileSync(path.join(tmp, 'server.json'), 'utf8');
    const synced = JSON.parse(raw);
    expect(synced.version).toBe('9.9.9');
    expect(synced.packages.map((entry: { version: string }) => entry.version)).toEqual(['9.9.9', '9.9.9']);
    expect(synced.name).toBe('io.github.demo/demo');
    expect(raw).toBe(JSON.stringify({ ...server, version: '9.9.9', packages: synced.packages }, null, 2) + '\n');
  });
});
