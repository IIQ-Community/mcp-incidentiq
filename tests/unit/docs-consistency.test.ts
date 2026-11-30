/**
 * The docs name only things that exist: tools, npm scripts, settings, repository files and headings.
 * Facts are read from their source (the router, package.json, src/config.ts, git), never hard-coded.
 * Markdown structure (headings, lists, links, fenced code) comes from marked's GFM lexer, so text inside
 * code spans, fences or HTML comments never counts as a heading, list item or link.
 *
 * Rules a doc must follow (a failure names the file and the token or link to fix):
 * - Any backticked snake_case token (`ticket_search`) is a tool name. A non-tool snake_case term is either
 *   reworded or added to NOT_TOOLS with a reason. `<prefix>_*` is accepted when a tool has that prefix.
 * - README's "Available MCP Tools" bullets list exactly the router's tools.
 * - `npm run <name>` and `npm test` name package.json scripts.
 * - IIQ_* names, `KEY=` lines in ```env blocks and "env" object keys in ```json blocks are SETTING_NAMES.
 * - Relative links and github.com/IIQ-Community/mcp-incidentiq blob|tree/main links point to tracked files,
 *   and a #fragment matches a GitHub heading anchor of its target exactly once.
 * - Headings are ATX (`## Title`). Setext headings and explicit anchors are rejected, so anchors here match
 *   GitHub's. Pages under docs/ never link with `../` (the docs site cannot resolve it).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { lexer, type Token, type Tokens } from 'marked';
import { describe, expect, it } from 'vitest';
import { SETTING_NAMES } from '../../src/config';
import { createToolRouter } from '../../src/router';
import { testClient } from '../helpers/client';

const ROOT = join(__dirname, '../..');
const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');
const REPO_URL = 'https://github.com/IIQ-Community/mcp-incidentiq';

/** Snake_case terms in the docs that are not tool names. */
const NOT_TOOLS = new Set([
  'sha_pinning_required', // a GitHub ruleset setting named in CONTRIBUTING's governance section
]);

const TRACKED = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const TRACKED_SET = new Set(TRACKED);
const ROOT_DOCS = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'SUPPORT.md',
  'tests/README.md',
];
const DOC_SET = [
  ...ROOT_DOCS.filter((file) => TRACKED_SET.has(file)),
  ...TRACKED.filter((file) => /^docs\/.*\.md$/.test(file) && !file.startsWith('docs/plans/')),
];

const TOOL_NAMES = new Set(
  createToolRouter(testClient())
    .listTools()
    .map((tool) => tool.name),
);
const SCRIPTS = new Set(Object.keys(JSON.parse(read('package.json')).scripts as Record<string, string>));

/** Each file's problems as "file: detail" lines, so a failure says exactly what to fix. */
function problems(check: (file: string, text: string) => string[]): string[] {
  return DOC_SET.flatMap((file) => check(file, read(file)).map((detail) => `${file}: ${detail}`));
}

/** Every token in a Markdown tree, depth first. HTML (comments included) and code are leaves. */
function* walk(tokens: Token[]): Generator<Token> {
  for (const token of tokens) {
    yield token;
    if (token.type === 'html' || token.type === 'code' || token.type === 'codespan') continue;
    const children: Token[] = [...((token as Tokens.Generic).tokens ?? []), ...((token as Tokens.List).items ?? [])];
    const table = token as Partial<Tokens.Table>;
    for (const cell of [...(table.header ?? []), ...(table.rows ?? []).flat()]) children.push(...cell.tokens);
    yield* walk(children);
  }
}

const tokensOf = (markdown: string): Token[] => [...walk(lexer(markdown))];

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Text with HTML character references decoded, as GitHub renders it. An unknown named reference throws, so
 * a doc using one fails loudly instead of being slugged or matched wrongly. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]*);/g, (whole, name: string) => {
    if (name[0] === '#') {
      const hex = /^#[xX]/.test(name);
      return String.fromCodePoint(Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    const decoded = NAMED_ENTITIES[name];
    if (decoded === undefined) throw new Error(`unsupported character reference ${whole}; add it to NAMED_ENTITIES`);
    return decoded;
  });
}

/** Contents of each code block whose info string's first word is `lang`. */
export function fencedBlocks(markdown: string, lang: string): string[] {
  return tokensOf(markdown)
    .filter(
      (token): token is Tokens.Code =>
        token.type === 'code' && decodeEntities(token.lang ?? '').split(/\s/)[0] === lang,
    )
    .map((token) => token.text);
}

/** Every rendered link and image destination: inline, reference-style and autolinked URLs, and the `href`,
 * `src` and `srcset` URLs of raw HTML (README's `<picture>` logo). HTML comments render nothing, so they're skipped. */
export function linkTargets(markdown: string): string[] {
  return tokensOf(markdown).flatMap((token) => {
    if (token.type === 'link' || token.type === 'image') return [(token as Tokens.Link).href];
    if (token.type !== 'html' || /^\s*<!--/.test(token.raw)) return [];
    // One pass: a comment (closed or running to the end) is matched and skipped, never stripped from the text.
    const attributes = /<!--[\s\S]*?(?:-->|$)|\b(href|src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
    return [...token.raw.matchAll(attributes)].flatMap((match) => {
      if (match[1] === undefined) return [];
      const value = decodeEntities(match[2] ?? match[3] ?? match[4]);
      return match[1].toLowerCase() === 'srcset'
        ? value
            .split(',')
            .map((candidate) => candidate.trim().split(/\s+/)[0])
            .filter(Boolean)
        : [value];
    });
  });
}

/** The keys of every "env" object in a fenced JSON example. A block that mentions "env" but is not valid
 * JSON is reported as a key the check rejects, so it cannot hide a setting. */
export function jsonEnvKeys(block: string): string[] {
  if (!block.includes('"env"')) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(block);
  } catch {
    return ['<a json block with "env" that does not parse>'];
  }
  const keys: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (key === 'env' && child && typeof child === 'object' && !Array.isArray(child))
          keys.push(...Object.keys(child));
        visit(child);
      }
    }
  };
  visit(parsed);
  return keys;
}

const NPM_COMMAND = /\bnpm\s+(\S+)(?:[ \t]+(?!npm\b)(\S+))?/g;
const SCRIPT_NAME = /^[A-Za-z][\w:.-]*$/;

/** The scripts a doc tells you to run. Only the canonical forms `npm run <name>` and `npm test` are understood;
 * any other way of invoking a script (npm options before or after `run`, `run-script`, a quoted name) is
 * returned as a `non-canonical …` entry, which is never a script, so the check fails until it is rewritten.
 * Inside code the name is taken exactly, as the shell passes it; in prose and in shell comments a trailing
 * `.` or `:` is sentence punctuation and is dropped. */
export function npmScripts(markdown: string): string[] {
  const code = tokensOf(markdown).filter((token) => token.type === 'code' || token.type === 'codespan');
  let prose = markdown;
  for (const token of code) prose = prose.split(token.raw).join(' ');
  const names = (text: string, isProse: boolean): string[] =>
    [...text.matchAll(NPM_COMMAND)].flatMap((match) => {
      const [command, word, argument = ''] = match;
      if (word === 'test' || /^test[.:,;)]*$/.test(word)) return ['test'];
      if (word.startsWith('-') && /\brun\b/.test(text.slice(match.index, text.indexOf('\n', match.index) >>> 0))) {
        return [`non-canonical "${command}" (write npm run <name>)`];
      }
      if (word === 'run-script') return [`non-canonical "${command}" (write npm run <name>)`];
      if (word !== 'run' || argument === '') return []; // a bare `npm run` names the command, not a script
      const name = isProse ? argument.replace(/[.:,;)]+$/, '') : argument;
      return SCRIPT_NAME.test(name) ? [name] : [`non-canonical "${command}" (write npm run <name>)`];
    });
  // A code line is split at shell separators (`;`, `&&`, `||`, `|`); text after a ` #` is a comment, read as prose.
  const inCode = code.flatMap((token) =>
    (token as Tokens.Code).text.split('\n').flatMap((line) => {
      const hash = /(^|\s)#/.exec(line);
      const command = hash ? line.slice(0, hash.index) : line;
      const comment = hash ? line.slice(hash.index) : '';
      return [...command.split(/;|&&|\|\||\|/).flatMap((part) => names(part, false)), ...names(comment, true)];
    }),
  );
  return [...inCode, ...names(prose, true)];
}

/** Rendered heading text: code spans keep their literal text; emphasis and links reduce to text; HTML drops. */
function plainText(tokens: Token[]): string {
  return tokens
    .map((token) => {
      if (token.type === 'html' || token.type === 'br') return '';
      if (token.type === 'codespan' || token.type === 'escape') return (token as Tokens.Codespan).text;
      const inner = (token as Tokens.Generic).tokens;
      if (token.type === 'text' && !inner) return decodeEntities((token as Tokens.Text).text);
      return plainText(inner ?? []);
    })
    .join('');
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;

export interface Anchors {
  /** Every anchor GitHub renders, in document order. */
  ids: string[];
  /** How many headings produced each base slug (a link to a repeated base is ambiguous). */
  baseCounts: Map<string, number>;
  /** Setext headings and explicit anchors, which this suite does not support. */
  unsupported: string[];
}

/** The heading anchors GitHub renders for a Markdown file. */
export function githubAnchors(markdown: string): Anchors {
  const ids: string[] = [];
  const emitted = new Set<string>();
  const baseCounts = new Map<string, number>();
  const unsupported: string[] = [];
  for (const token of tokensOf(markdown)) {
    if (token.type === 'html' && /<a\s[^>]*\b(name|id)\s*=/i.test(token.raw)) {
      unsupported.push(`explicit anchor ${token.raw.trim()}`);
    }
    if (token.type === 'code' && FENCE.test(token.raw)) {
      const lines = token.raw.trimEnd().split('\n');
      const close = lines.length > 1 ? lines[lines.length - 1] : '';
      // CommonMark: a closing fence carries only spaces. marked also closes on trailing text; GitHub does not.
      if (FENCE.test(close) && !/^ {0,3}(`{3,}|~{3,})[ \t]*$/.test(close)) {
        unsupported.push(`fence closed by "${close.trim()}" (a closing fence carries no text)`);
      }
    }
    if (token.type !== 'heading') continue;
    const heading = token as Tokens.Heading;
    if (!/^ {0,3}#/.test(heading.raw)) unsupported.push(`Setext heading "${heading.text}" (use ## instead)`);
    if (/\{#[\w-]+\}/.test(heading.text)) unsupported.push(`explicit anchor in heading "${heading.text}"`);
    const base = plainText(heading.tokens)
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .replace(/ /g, '-');
    let id = base;
    for (let n = 1; emitted.has(id); n++) id = `${base}-${n}`;
    emitted.add(id);
    ids.push(id);
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }
  return { ids, baseCounts, unsupported };
}

/** Problems with one link from `source`, or none when it is outside the repository or resolves. */
function linkProblems(source: string, rawTarget: string): string[] {
  const target = rawTarget;
  let path: string;
  let fragment: string | undefined;
  if (target.startsWith(REPO_URL)) {
    const rest = /^(?:\/(blob|tree)\/main\/([^#?]+)|\/)?(?:\?[^#]*)?(?:#([\s\S]*))?$/.exec(
      target.slice(REPO_URL.length),
    );
    if (!rest) return []; // issues, releases, actions and other GitHub pages are not files
    path = rest[2] ? decodeURIComponent(rest[2]) : 'README.md';
    // GitHub's repository page always has #readme (the README box), so only a real heading fragment is checked.
    fragment = !rest[2] && rest[3] === 'readme' ? undefined : rest[3];
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    return []; // third-party and mailto links are out of scope
  } else {
    const hashAt = target.indexOf('#');
    const relative = (hashAt < 0 ? target : target.slice(0, hashAt)).split('?')[0];
    fragment = hashAt < 0 ? undefined : target.slice(hashAt + 1);
    // GitHub resolves "/path" from the repository root and "path" from the linking file's directory.
    const base = relative.startsWith('/') ? '.' : dirname(source);
    path = relative ? normalize(join(base, decodeURIComponent(relative))).replace(/\\/g, '/') : source;
  }
  path = path.replace(/\/$/, '');
  if (!TRACKED_SET.has(path) && !TRACKED.some((file) => file.startsWith(`${path}/`))) {
    return [`link ${target} points to ${path}, which is not a tracked file`];
  }
  if (fragment === undefined || fragment === '' || !path.endsWith('.md')) return [];
  const anchors = githubAnchors(read(path));
  if (!anchors.ids.includes(fragment)) return [`link ${target}: ${path} has no heading #${fragment}`];
  const repeats = anchors.baseCounts.get(fragment) ?? 0;
  return repeats > 1 ? [`link ${target}: ${path} has ${repeats} headings with anchor #${fragment}`] : [];
}

/** The first line of each rendered list item in a section, from its heading to the next heading of the same
 * or a higher level. Lines in fences, code or HTML comments are not list items, so they never count. */
export function sectionItems(markdown: string, heading: string): string[] {
  const level = /^#+/.exec(heading)![0].length;
  const title = heading.replace(/^#+\s+/, '');
  const top = lexer(markdown);
  const start = top.findIndex((token) => token.type === 'heading' && token.depth === level && token.text === title);
  if (start < 0) return [];
  const items: string[] = [];
  for (const inner of walk(top.slice(start + 1))) {
    if (inner.type === 'heading' && inner.depth <= level) break;
    if (inner.type === 'list_item') items.push((inner as Tokens.ListItem).text.split('\n')[0]);
  }
  return items;
}

describe('githubAnchors', () => {
  it('suffixes repeated headings with the smallest unused number', () => {
    expect(githubAnchors('# Setup\n## Setup-1\n## Setup\n').ids).toEqual(['setup', 'setup-1', 'setup-2']);
  });

  it('reduces inline code, links and emphasis to text and drops punctuation and emoji', () => {
    expect(githubAnchors('## The `ticket_search` [tool](x.md) **now**\n#### 🎫 Tickets (15 tools)\n').ids).toEqual([
      'the-ticket_search-tool-now',
      '-tickets-15-tools',
    ]);
  });

  it('ignores headings inside fenced code', () => {
    expect(githubAnchors('```bash\n# not a heading\n```\n## Real\n').ids).toEqual(['real']);
  });

  it('reports Setext headings and explicit anchors as unsupported', () => {
    expect(githubAnchors('Title\n=====\n\nText <a name="x"></a>\n').unsupported).toHaveLength(2);
    expect(githubAnchors('- item\n---\n').unsupported).toEqual([]);
  });

  it('drops emphasis delimiters but keeps underscores that are text or code', () => {
    const text = '## _Setup_\n## __Bold__ and `ticket_search`\n## _ticket_search_\n## `_Setup_`\n';
    expect(githubAnchors(text).ids).toEqual(['setup', 'bold-and-ticket_search', 'ticket_search', '_setup_']);
  });

  it('gives the anchors the docs link to today', () => {
    expect(githubAnchors(read('README.md')).ids).toContain('available-mcp-tools');
    expect(githubAnchors(read('CONTRIBUTING.md')).ids).toEqual(
      expect.arrayContaining(['repository-governance', 'enforcement', 'automated-releases']),
    );
  });
});

describe('Markdown helpers', () => {
  it('finds titled, reference-style and autolinked links, but not links in code or HTML comments', () => {
    const text = [
      '[a](x.md#h "title") [b][ref] https://github.com/IIQ-Community/mcp-incidentiq/blob/main/BARE.md',
      '``[c](code.md) https://github.com/IIQ-Community/mcp-incidentiq/blob/main/CODE.md``',
      '<!-- [d](comment.md)',
      '[e]: hidden.md -->',
      '```',
      '[f](fenced.md)',
      '```',
      '',
      '[ref]: NOPE.md',
    ].join('\n');
    expect(linkTargets(text)).toEqual([
      'x.md#h',
      'NOPE.md',
      'https://github.com/IIQ-Community/mcp-incidentiq/blob/main/BARE.md',
    ]);
  });

  it('reads fences in blockquotes and unclosed at the end of a file, and rejects a closing fence with text', () => {
    expect(fencedBlocks('> ~~~env\n> DEBUG_APl=false\n> ~~~\n', 'env')).toEqual(['DEBUG_APl=false']);
    expect(fencedBlocks('Text\n\n~~~env\nDEBUG_APl=false\n', 'env')).toEqual(['DEBUG_APl=false']);
    expect(githubAnchors('~~~~env\nA=1\n~~~~`\nB=2\n').unsupported).toHaveLength(1);
    expect(githubAnchors('~~~~env\nA=1\n~~~~\n').unsupported).toEqual([]);
  });

  it('decodes character references in heading text and fence info strings, but not in code spans', () => {
    expect(githubAnchors('## Setup &amp; Usage\n## `a&amp;b` &#65;\n').ids).toEqual(['setup--usage', 'aampb-a']);
    expect(fencedBlocks('~~~e&#110;v\nDEBUG_APl=false\n~~~\n', 'env')).toEqual(['DEBUG_APl=false']);
    expect(() => githubAnchors('## A &bogus; B\n')).toThrow(/unsupported character reference/);
  });

  it('checks the URLs of raw HTML images and links, except inside comments', () => {
    const html = [
      '<picture>',
      '  <source media="(prefers-color-scheme: dark)" srcset="docs/a-dark.svg 1x, docs/a-dark@2x.svg 2x">',
      '  <img src=\'docs/a.svg\' alt="logo">',
      '  <img src=docs/unquoted.svg alt=logo>',
      '</picture>',
      '',
      '<!-- <img src="commented.svg"> -->',
      '',
      'Text <a href="x.md">x</a>.',
      '',
      '<div><img src="docs/kept.svg"> <!-- <img src="hidden.svg"></div>',
    ].join('\n');
    expect(linkTargets(html)).toEqual([
      'docs/a-dark.svg',
      'docs/a-dark@2x.svg',
      'docs/a.svg',
      'docs/unquoted.svg',
      'x.md',
      'docs/kept.svg',
    ]);
  });

  it('reads npm scripts exactly in code, and only in their canonical form', () => {
    const text = [
      'Run `npm run test:` or npm run build. Then npm test.',
      '```bash',
      '# Build with npm run build.',
      'npm run build.',
      'npm test',
      'npm ci',
      'npm test; npm run bild && npm run build | cat',
      'npm run # List available scripts',
      '```',
    ].join('\n');
    expect(npmScripts(text).sort()).toEqual(
      ['bild', 'build', 'build', 'build', 'build.', 'test', 'test', 'test', 'test:'].sort(),
    );
    for (const command of [
      'npm --quiet run test:coverge',
      'npm run --loglevel error test:coverage',
      'npm run "test:coverge"',
      'npm run-script lint',
    ]) {
      expect(npmScripts(`\`\`\`bash\n${command}\n\`\`\`\n`)).toEqual([expect.stringMatching(/^non-canonical/)]);
    }
    expect(npmScripts('```bash\nnpm --version\nnpm install\n```\nAn `npm run` script.\n')).toEqual([]);
  });

  it('reads every env object in fenced JSON by its parsed keys', () => {
    expect(jsonEnvKeys('{"env":{"IIQ_API_KEY":"placeholder}","DEBUG_APl":"false"}}')).toEqual([
      'IIQ_API_KEY',
      'DEBUG_APl',
    ]);
    expect(jsonEnvKeys('{"mcpServers":{"x":{"env":{"A":"1"}}}}')).toEqual(['A']);
    expect(jsonEnvKeys('{"env": {"A": "1",}}')).toHaveLength(1);
    expect(jsonEnvKeys('{"other": 1}')).toEqual([]);
  });

  it('takes section items from rendered list items only', () => {
    const text = [
      '### List',
      '```md',
      '- `fenced` - no',
      '```',
      '<!--',
      '- `commented` - no',
      '-->',
      'Prose with `npm run x`.',
      '- `real` - yes',
      '> ### Quoted heading',
      '> - `quoted` - no',
      '## Next',
      '- `after` - no',
    ].join('\n');
    expect(sectionItems(text, '### List')).toEqual(['`real` - yes']);
  });
});

describe('docs consistency', () => {
  it('names only real tools in backticks', () => {
    const prefixes = [...TOOL_NAMES].map((name) => name.split('_')[0]);
    const bad = problems((_, text) => [
      ...[...text.matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g)]
        .map((match) => match[1])
        .filter((token) => !TOOL_NAMES.has(token) && !NOT_TOOLS.has(token))
        .map((token) => `unknown tool \`${token}\``),
      ...[...text.matchAll(/`([a-z][a-z0-9]*)_\*`/g)]
        .map((match) => match[1])
        .filter((prefix) => !prefixes.includes(prefix))
        .map((prefix) => `no tool has the prefix \`${prefix}_*\``),
    ]);
    expect(bad).toEqual([]);
  });

  it("lists exactly the router's tools in README's Available MCP Tools", () => {
    // A bullet names one or more tools before its description: "- `a` / `b` - what they do".
    const listed = sectionItems(read('README.md'), '### Available MCP Tools').flatMap((line) => {
      const names = /^((?:`[a-z][a-z0-9_]*`(?: \/ )?)+) - /.exec(line)?.[1] ?? '';
      return [...names.matchAll(/`([a-z][a-z0-9_]*)`/g)].map((match) => match[1]);
    });
    expect([...new Set(listed)].sort()).toEqual([...TOOL_NAMES].sort());
  });

  it('names only package.json scripts', () => {
    const bad = problems((_, text) =>
      npmScripts(text)
        .filter((script) => !SCRIPTS.has(script))
        .map((script) => (script.startsWith('non-canonical') ? script : `unknown script \`npm run ${script}\``)),
    );
    expect(bad).toEqual([]);
  });

  it("lists every package.json script in CONTRIBUTING's Available Scripts, in package.json order", () => {
    // Each bullet starts with the script it describes; a mention later in a bullet or in prose does not count.
    const listed = sectionItems(read('CONTRIBUTING.md'), '### Available Scripts').flatMap((line) =>
      [...(/^((?:`npm run [a-z][\w:-]*`(?: \/ )?)+)/.exec(line)?.[1] ?? '').matchAll(/`npm run ([a-z][\w:-]*)`/g)].map(
        (match) => match[1],
      ),
    );
    expect([...new Set(listed)]).toEqual([...SCRIPTS]);
  });

  it('names only settings the server reads', () => {
    const settings = new Set<string>(SETTING_NAMES);
    // `IIQ_API_*` names a family: some setting must start with it. Any other IIQ_ name must be exact.
    const isSetting = (name: string): boolean =>
      name.endsWith('*') ? SETTING_NAMES.some((setting) => setting.startsWith(name.slice(0, -1))) : settings.has(name);
    const bad = problems((_, text) => {
      const named = [...text.matchAll(/\bIIQ_[A-Za-z0-9_]*\*?/g)].map((match) => match[0]);
      const envLines = fencedBlocks(text, 'env').flatMap((block) =>
        [...block.matchAll(/^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=/gm)].map((match) => match[1]),
      );
      const jsonEnv = fencedBlocks(text, 'json').flatMap(jsonEnvKeys);
      return [...named, ...envLines, ...jsonEnv]
        .filter((name) => !isSetting(name))
        .map((name) => `unknown setting ${name}`);
    });
    expect(bad).toEqual([]);
  });

  it('links only to tracked files and existing headings', () => {
    const bad = problems((file, text) => linkTargets(text).flatMap((target) => linkProblems(file, target)));
    expect(bad).toEqual([]);
  });

  it('uses only ATX headings and no explicit anchors', () => {
    expect(problems((_, text) => githubAnchors(text).unsupported)).toEqual([]);
  });

  it('never links with ../ from a docs site page', () => {
    const bad = problems((file, text) =>
      file.startsWith('docs/')
        ? linkTargets(text)
            .filter((target) => target.startsWith('../'))
            .map((target) => `links to ${target}`)
        : [],
    );
    expect(bad).toEqual([]);
  });
});
