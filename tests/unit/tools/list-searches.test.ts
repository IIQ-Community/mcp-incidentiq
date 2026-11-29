import { describe, it, expect, beforeAll, afterEach, afterAll, beforeEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { handleTeamTool } from '../../../src/tools/teams';
import { handlePurchaseOrderTool } from '../../../src/tools/purchaseorders';
import { handlePartsTool } from '../../../src/tools/parts';
import { testClient } from '../../helpers/client';

const BASE = 'https://test.incidentiq.com/api/v1.0';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Live IIQ GET list: pages only via $p/$s and reports Paging.TotalRows (verified 2026-11-06). */
function listHandler(path: string, rows: object[]) {
  return http.get(`${BASE}${path}`, ({ request }) => {
    const url = new URL(request.url);
    const p = Number(url.searchParams.get('$p') ?? 0);
    const s = Number(url.searchParams.get('$s') ?? 20);
    const items = rows.slice(p * s, p * s + s);
    return HttpResponse.json({
      Items: items,
      ItemCount: items.length,
      Paging: { PageIndex: p, PageSize: s, TotalRows: rows.length },
    });
  });
}

/** Live IIQ rejects POST searches on these resources with 405 (verified 2026-11-06). */
const postRejected = (path: string) => http.post(`${BASE}${path}`, () => new HttpResponse(null, { status: 405 }));

describe('team_search', () => {
  beforeEach(() =>
    server.use(
      postRejected('/teams'),
      listHandler('/teams/all', [
        { TeamId: 't1', TeamName: 'Network Team', Description: 'Wi-Fi and switching' },
        { TeamId: 't2', TeamName: 'Device Repair', Description: 'Chromebook depot' },
        { TeamId: 't3', TeamName: 'Help Desk', Description: 'Tier 1 phones' },
      ]),
    ),
  );

  it('filters the team list by name or description', async () => {
    const text = (await handleTeamTool('team_search', { searchText: 'chromebook' }, testClient())).content[0].text;
    expect(text).toBe(
      'Found 1 teams (showing 1):\n\n• Device Repair\n  Description: Chromebook depot\n  ID: t2\n\nPage 1 of 1',
    );
  });

  it('pages the filtered list', async () => {
    const text = (await handleTeamTool('team_search', { pageSize: 2, pageIndex: 1 }, testClient())).content[0].text;
    expect(text).toBe(
      'Found 3 teams (showing 1):\n\n• Help Desk\n  Description: Tier 1 phones\n  ID: t3\n\nPage 2 of 2',
    );
  });

  it('says when nothing matches', async () => {
    const text = (await handleTeamTool('team_search', { searchText: 'zzz' }, testClient())).content[0].text;
    expect(text).toBe('No teams match your search.');
  });

  it('notes when the team list was too large to read completely', async () => {
    // Every page comes back full, so iiqListAll stops at its page cap and reports truncation.
    server.use(
      http.get(`${BASE}/teams/all`, ({ request }) => {
        const s = Number(new URL(request.url).searchParams.get('$s'));
        const items = Array.from({ length: s }, (_, i) => ({ TeamId: `t${i}`, TeamName: 'Bulk Team' }));
        return HttpResponse.json({ Items: items, ItemCount: s, Paging: { TotalRows: 50000 } });
      }),
    );
    const text = (await handleTeamTool('team_search', { pageSize: 1 }, testClient())).content[0].text;
    expect(text).toMatch(/^Found 10000 teams \(showing 1\):/);
    expect(text.endsWith('Note: the full list was too large to read completely; results may be incomplete.')).toBe(
      true,
    );
  });
});

describe('purchaseorder_search', () => {
  beforeEach(() =>
    server.use(
      postRejected('/purchaseorders'),
      listHandler('/purchaseorders', [
        {
          PurchaseOrderId: 'po1',
          PoNumber: 'PO-2026-001',
          Notes: 'Chromebook screens',
          IsApproved: false,
          IsClosed: false,
          CreatedDate: '2026-01-10T00:00:00',
        },
        {
          PurchaseOrderId: 'po2',
          PoNumber: 'PO-2026-002',
          Notes: 'Projector bulbs',
          IsApproved: true,
          IsClosed: false,
          CreatedDate: '2026-03-02T00:00:00',
        },
        {
          PurchaseOrderId: 'po3',
          PoNumber: 'PO-2025-090',
          Notes: 'Cables',
          IsApproved: true,
          IsClosed: true,
          CreatedDate: '2025-11-20T00:00:00',
        },
      ]),
    ),
  );

  const poText = async (args: object) =>
    (await handlePurchaseOrderTool('purchaseorder_search', args, testClient())).content[0].text;
  const ids = (text: string) => [...text.matchAll(/^  ID: (\S+)$/gm)].map((m) => m[1]);

  it('filters by text in the PO number or notes', async () => {
    expect(ids(await poText({ searchText: 'projector' }))).toEqual(['po2']);
    expect(ids(await poText({ searchText: '2026-001' }))).toEqual(['po1']);
  });

  it('maps status onto IsApproved/IsClosed', async () => {
    expect(ids(await poText({ status: 'pending' }))).toEqual(['po1']);
    expect(ids(await poText({ status: 'approved' }))).toEqual(['po2']);
    expect(ids(await poText({ status: 'completed' }))).toEqual(['po3']);
  });

  it('filters by creation date range', async () => {
    const text = await poText({ dateFrom: '2026-01-01', dateTo: '2026-02-01' });
    expect(text).toBe(
      'Found 1 purchase orders (showing 1):\n\n• PO PO-2026-001 — Not approved, Open\n  Created: 2026-01-10\n' +
        '  Notes: Chromebook screens\n  ID: po1\n\nPage 1 of 1',
    );
  });

  it('treats both date bounds as inclusive whole days', async () => {
    server.use(
      listHandler('/purchaseorders', [
        { PurchaseOrderId: 'late', PoNumber: 'PO-1', CreatedDate: '2026-02-01T21:45:00' },
        { PurchaseOrderId: 'early', PoNumber: 'PO-2', CreatedDate: '2026-01-01T00:05:00' },
        { PurchaseOrderId: 'after', PoNumber: 'PO-3', CreatedDate: '2026-02-02T00:01:00' },
      ]),
    );
    expect(ids(await poText({ dateFrom: '2026-01-01', dateTo: '2026-02-01' }))).toEqual(['late', 'early']);
  });

  it('says when nothing matches', async () => {
    expect(await poText({ searchText: 'zzz' })).toBe('No purchase orders match your search.');
  });

  it('flags the result when the PO list was too large to read completely', async () => {
    // 10 full pages of 1000 with more remaining hits the iiqListAll cap.
    const rows = Array.from({ length: 10_500 }, (_, i) => ({ PurchaseOrderId: `po${i}`, PoNumber: `PO-${i}` }));
    server.use(listHandler('/purchaseorders', rows));
    const text = await poText({});
    expect(text).toMatch(/^Found 10000 purchase orders \(showing 20\):/);
    expect(text.endsWith('Note: the full list was too large to read completely; results may be incomplete.')).toBe(
      true,
    );
  });
});

describe('parts searches', () => {
  // Live GET /parts items: Name, PartId, QuantityOnHand, StandardCostEach, StandardSupplierId (no PartNumber/Category).
  beforeEach(() =>
    server.use(
      postRejected('/parts'),
      listHandler('/parts', [
        {
          PartId: 'p1',
          Name: 'Chromebook 3100 Screen',
          QuantityOnHand: 4,
          StandardCostEach: 45,
          StandardSupplierId: 's1',
        },
        {
          PartId: 'p2',
          Name: 'Chromebook 3100 Keyboard',
          QuantityOnHand: 9,
          StandardCostEach: 30,
          StandardSupplierId: 's2',
        },
        { PartId: 'p3', Name: 'iPad Charger', QuantityOnHand: 12, StandardCostEach: 19, StandardSupplierId: 's1' },
      ]),
    ),
  );

  it('parts_search filters the parts list by text and supplier', async () => {
    const text = (await handlePartsTool('parts_search', { searchText: 'chromebook', supplierId: 's1' }, testClient()))
      .content[0].text;
    expect(text).toContain('Found 1 parts');
    expect(text).toContain('Chromebook 3100 Screen');
    expect(text).not.toContain('Keyboard');
    expect(text).not.toContain('iPad');
  });

  it('parts_get_chromebook_parts lists only Chromebook parts', async () => {
    const text = (await handlePartsTool('parts_get_chromebook_parts', { model: '3100' }, testClient())).content[0].text;
    expect(text).toContain('Chromebook 3100 Screen');
    expect(text).toContain('Chromebook 3100 Keyboard');
    expect(text).not.toContain('iPad');
  });

  it('parts_find_by_number matches the part name/number case-insensitively', async () => {
    const text = (await handlePartsTool('parts_find_by_number', { partNumber: 'ipad charger' }, testClient()))
      .content[0].text;
    expect(text).toContain('Name: iPad Charger');
    expect(text).toContain('ID: p3');
  });

  it('parts_find_by_number reports a missing part', async () => {
    const text = (await handlePartsTool('parts_find_by_number', { partNumber: 'NOPE-1' }, testClient())).content[0]
      .text;
    expect(text).toBe('No part found with number: NOPE-1');
  });
});
