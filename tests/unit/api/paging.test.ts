import { describe, it, expect } from 'vitest';
import {
  formatListPage,
  iiqListAll,
  iiqServerTotal,
  iiqPage,
  iiqPagingParams,
  withTruncationNote,
  TRUNCATION_NOTE,
  type IIQRequester,
} from '../../../src/api/paging';
import type { ToolResult } from '../../../src/tools/result';

/** In-memory IIQ GET list: pages via $p/$s; `withTotal: false` omits Paging.TotalRows. */
function fakeList(rowCount: number, { withTotal = true } = {}) {
  const rows = Array.from({ length: rowCount }, (_, i) => ({ id: i }));
  const pagesRequested: number[] = [];
  const client: IIQRequester = {
    async request<R>({ params }: { params?: Record<string, unknown> }): Promise<R> {
      const p = Number(params?.$p ?? 0);
      const s = Number(params?.$s ?? 20);
      pagesRequested.push(p);
      const items = rows.slice(p * s, p * s + s);
      return {
        Items: items,
        ItemCount: items.length,
        ...(withTotal ? { Paging: { TotalRows: rows.length } } : {}),
      } as R;
    },
  };
  return { client, pagesRequested };
}

describe('iiqListAll', () => {
  it('concatenates every page and stops at TotalRows', async () => {
    const { client, pagesRequested } = fakeList(25);
    const result = await iiqListAll<{ id: number }>(client, '/x', { pageSize: 10 });
    expect(result.items.map((r) => r.id)).toEqual(Array.from({ length: 25 }, (_, i) => i));
    expect(result).toMatchObject({ total: 25, truncated: false });
    expect(pagesRequested).toEqual([0, 1, 2]);
  });

  it('stops on an exactly-full last page when TotalRows says the list is complete', async () => {
    const { client, pagesRequested } = fakeList(20);
    const result = await iiqListAll(client, '/x', { pageSize: 10 });
    expect(result).toMatchObject({ total: 20, truncated: false });
    expect(pagesRequested).toEqual([0, 1]);
  });

  it('reports truncated when the page cap is reached before the end of the list', async () => {
    const { client, pagesRequested } = fakeList(35);
    const result = await iiqListAll(client, '/x', { pageSize: 10, maxPages: 2 });
    expect(result.items).toHaveLength(20);
    expect(result).toMatchObject({ total: 35, truncated: true });
    expect(pagesRequested).toEqual([0, 1]);
  });

  it('keeps paging past a full page when the response has no TotalRows (ItemCount is only the page count)', async () => {
    const { client } = fakeList(25, { withTotal: false });
    const result = await iiqListAll(client, '/x', { pageSize: 10 });
    expect(result.items).toHaveLength(25);
    expect(result).toMatchObject({ total: 25, truncated: false });
  });

  it('reports truncated when the cap is hit without TotalRows and every page was full', async () => {
    const { client } = fakeList(25, { withTotal: false });
    const result = await iiqListAll(client, '/x', { pageSize: 10, maxPages: 2 });
    expect(result.items).toHaveLength(20);
    expect(result.truncated).toBe(true);
  });
});

describe('truncation disclosure', () => {
  it('iiqPage flags a truncated source list and omits the flag otherwise', () => {
    expect(iiqPage([1, 2, 3], 0, 2, true)).toMatchObject({ Truncated: true, Paging: { TotalRows: 3 } });
    expect(iiqPage([1, 2, 3], 0, 2)).not.toHaveProperty('Truncated');
  });

  it('withTruncationNote appends the note only when truncated', () => {
    const make = (): ToolResult => ({ content: [{ type: 'text', text: 'Found 2 parts' }] });
    expect(withTruncationNote(true, make()).content[0].text).toBe(`Found 2 parts${TRUNCATION_NOTE}`);
    expect(withTruncationNote(false, make()).content[0].text).toBe('Found 2 parts');
  });
});

describe('formatListPage', () => {
  const base = { pageSize: 2, noun: 'widgets', emptyText: 'No widgets found.', render: (n: number) => `• w${n}` };
  const text = (opts: Partial<Parameters<typeof formatListPage<number>>[0]> & { rows: number[] }) =>
    formatListPage<number>({ ...base, ...opts }).content[0].text;

  it('renders the header, every row on the page and the footer', () => {
    expect(text({ rows: [1, 2, 3] })).toBe('Found 3 widgets (showing 2):\n\n• w1\n\n• w2\n\nPage 1 of 2');
    expect(text({ rows: [1, 2, 3], pageIndex: 1 })).toBe('Found 3 widgets (showing 1):\n\n• w3\n\nPage 2 of 2');
  });

  it('uses emptyText only when nothing matched, on any page', () => {
    expect(text({ rows: [] })).toBe('No widgets found.');
    expect(text({ rows: [], pageIndex: 4 })).toBe('No widgets found.');
  });

  it('reports a page past the end with the match and page counts', () => {
    expect(text({ rows: [1], pageIndex: 1 })).toBe('Page 2 is past the end: 1 widgets match (1 page).');
    expect(text({ rows: [1, 2, 3], pageIndex: 7 })).toBe('Page 8 is past the end: 3 widgets match (2 pages).');
  });

  it('normalises out-of-range paging input', () => {
    expect(text({ rows: [1, 2, 3], pageIndex: -1 })).toBe(text({ rows: [1, 2, 3], pageIndex: 0 }));
    expect(text({ rows: [1, 2, 3], pageIndex: 1.7 })).toBe(text({ rows: [1, 2, 3], pageIndex: 1 }));
    expect(text({ rows: [1, 2, 3], pageIndex: Number.NaN })).toBe(text({ rows: [1, 2, 3], pageIndex: 0 }));
    expect(text({ rows: [1, 2, 3], pageSize: 0 })).toBe('Found 3 widgets (showing 1):\n\n• w1\n\nPage 1 of 3');
    expect(text({ rows: [1, 2, 3], pageSize: -5 })).toBe('Found 3 widgets (showing 1):\n\n• w1\n\nPage 1 of 3');
  });

  it('appends the truncation note to every outcome when the source list was truncated', () => {
    expect(text({ rows: [1], truncated: true })).toBe(
      `Found 1 widgets (showing 1):\n\n• w1\n\nPage 1 of 1${TRUNCATION_NOTE}`,
    );
    expect(text({ rows: [], truncated: true })).toBe(`No widgets found.${TRUNCATION_NOTE}`);
    expect(text({ rows: [1], pageIndex: 3, truncated: true })).toBe(
      `Page 4 is past the end: 1 widgets match (1 page).${TRUNCATION_NOTE}`,
    );
  });
});

describe('formatListPage with a server total (rows are already the page)', () => {
  const base = { pageSize: 2, noun: 'widgets', emptyText: 'No widgets found.', render: (n: number) => `• w${n}` };
  const text = (opts: Partial<Parameters<typeof formatListPage<number>>[0]> & { rows: number[] }) =>
    formatListPage<number>({ ...base, ...opts }).content[0].text;

  it('renders every given row, counts from the total and pages by the total', () => {
    expect(text({ rows: [5, 6, 7], pageSize: 3, pageIndex: 1, total: 10 })).toBe(
      'Found 10 widgets (showing 3):\n\n• w5\n\n• w6\n\n• w7\n\nPage 2 of 4',
    );
  });

  it('does not slice the page by pageIndex a second time', () => {
    expect(text({ rows: [9], pageSize: 1, pageIndex: 8, total: 9 })).toBe(
      'Found 9 widgets (showing 1):\n\n• w9\n\nPage 9 of 9',
    );
  });

  it('reports an empty page with a non-zero total as past the end', () => {
    expect(text({ rows: [], pageIndex: 5, total: 3 })).toBe('Page 6 is past the end: 3 widgets match (2 pages).');
  });

  it('uses emptyText when the total is zero', () => {
    expect(text({ rows: [], total: 0 })).toBe('No widgets found.');
  });

  it('can render the page through a custom page renderer', () => {
    expect(text({ rows: [1, 2], total: 2, renderPage: (rows) => `rows=${rows.join('+')}` })).toBe(
      'Found 2 widgets (showing 2):\n\nrows=1+2\n\nPage 1 of 1',
    );
  });
});

describe('iiqPagingParams', () => {
  it('sends the same whole-number paging formatListPage displays (no fractional or negative $p/$s)', () => {
    expect(iiqPagingParams(1.9, 2.8)).toEqual({ $p: 1, $s: 2 });
    expect(iiqPagingParams(-3, -5)).toEqual({ $p: 0, $s: 1 });
    expect(iiqPagingParams(Number.NaN, Number.NaN)).toEqual({ $p: 0, $s: 1 });
    expect(iiqPagingParams(2, 25)).toEqual({ $p: 2, $s: 25 });
  });

  it("matches formatListPage's page label for the same raw input", () => {
    const text = formatListPage({
      rows: [1, 2],
      total: 30,
      pageIndex: 1.9,
      pageSize: 2.8,
      noun: 'rows',
      emptyText: '',
      render: String,
    }).content[0].text;
    expect(text).toContain(`Page ${iiqPagingParams(1.9, 2.8).$p + 1} of 15`);
  });
});

describe('iiqServerTotal', () => {
  // Codex review: the request rounds the index down, so the first-page check must too.
  it.each([0, 0.5, -1])('trusts an empty first page (pageIndex %s) without re-reading it', async (pageIndex) => {
    const reads: number[] = [];
    const total = await iiqServerTotal({ Items: [] }, pageIndex, async (index) => {
      reads.push(index);
      return { Items: [] };
    });
    expect(total).toBe(0);
    expect(reads).toEqual([]);
  });

  it('re-reads page 0 for an empty later page', async () => {
    const reads: number[] = [];
    const total = await iiqServerTotal({ Items: [] }, 2.5, async (index) => {
      reads.push(index);
      return { Items: [], Paging: { TotalRows: 7 } };
    });
    expect(total).toBe(7);
    expect(reads).toEqual([0]);
  });
});
