import { describe, it, expect, vi, beforeAll, afterEach, afterAll } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { createToolRouter } from '../../src/router';
import type { IncidentIQClient } from '../../src/api/client';
import { withClient } from '../helpers/client';
import { handleAnalyticsTool } from '../../src/tools/analytics';
import { handleAssetTool } from '../../src/tools/assets';
import { handleCustomFieldTool } from '../../src/tools/customfields';
import { handleIssuesTool } from '../../src/tools/issues';
import { handleLocationTool } from '../../src/tools/locations';
import { handleNotificationTool } from '../../src/tools/notifications';
import { handlePartsTool } from '../../src/tools/parts';
import { handlePurchaseOrderTool } from '../../src/tools/purchaseorders';
import { handleSlaTool } from '../../src/tools/slas';
import { handleTeamTool } from '../../src/tools/teams';
import { handleTicketTool } from '../../src/tools/tickets';
import { handleUserTool } from '../../src/tools/users';
import { RECORD_LOOKUPS } from '../../src/tools/metadata';

/**
 * Calls a module handler directly, bypassing the router's argument validation (Spec A), so these tests keep
 * proving the second layer: pathSegment() and the handlers' own ID checks.
 */
const MODULES = {
  analytics_: handleAnalyticsTool,
  asset_: handleAssetTool,
  customfield_: handleCustomFieldTool,
  issues_: handleIssuesTool,
  location_: handleLocationTool,
  notification_: handleNotificationTool,
  parts_: handlePartsTool,
  purchaseorder_: handlePurchaseOrderTool,
  sla_: handleSlaTool,
  team_: handleTeamTool,
  ticket_: handleTicketTool,
  user_: handleUserTool,
};
function moduleCall(name: string, args: Record<string, unknown>) {
  const [, handler] = Object.entries(MODULES).find(([prefix]) => name.startsWith(prefix))!;
  return withClient(handler)(name, args);
}

const BASE = 'https://test.incidentiq.com/api/v1.0';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('tool router', () => {
  const router = createToolRouter();
  const TICKET = '0f8fad5b-d9cb-469f-a165-70867728950e';

  it('routes every advertised tool to a handler', () => {
    const unroutable = router
      .listTools()
      .map((tool) => tool.name)
      .filter((name) => router.routeFor(name) === undefined);
    expect(unroutable).toEqual([]);
  });

  it('has a handler for every advertised tool (none answers "Unknown tool")', async () => {
    // Every IIQ request fails fast: only the dispatch is under test here.
    server.use(http.all(`${BASE}/*`, () => new HttpResponse(null, { status: 404 })));
    const unhandled: string[] = [];
    for (const tool of router.listTools()) {
      const required = (tool.inputSchema.required as string[] | undefined) ?? [];
      const args = Object.fromEntries(required.map((key) => [key, TICKET]));
      const text = (await router.callTool(tool.name, args)).content[0]?.text ?? '';
      if (/unknown\b.*\btool/i.test(text)) unhandled.push(tool.name);
    }
    expect(unhandled).toEqual([]);
  });

  it('no longer advertises tools IIQ cannot back (no endpoint, writes, duplicates, canned text)', () => {
    const removed = [
      'user_get_parents',
      'user_get_permissions',
      'user_get_groups',
      'user_get_user_groups',
      'asset_toggle_favorite',
      'location_get_campuses',
      'location_get_hierarchy',
      'location_get_available_rooms',
      'location_get_children',
      'location_get_users',
      'location_get_tickets',
      'parts_get_order_details',
      'parts_get_pending_orders',
      'parts_get_compatible',
      'parts_get_ticket_parts',
      'parts_get_common_repairs',
      'parts_get_repair_costs',
      'parts_get_by_location',
      'parts_record_usage',
      'parts_transfer',
      'issues_get_categories',
      'issues_get_category_hierarchy',
      'issues_get_common_categories',
      'issues_get_priorities',
      'issues_get_priority_sla',
      'issues_get_chromebook_issues',
      'issues_get_network_issues',
      'issues_get_parent_portal',
      'issues_get_templates',
      'issues_get_by_building',
      'issues_get_recurring',
      'issues_get_seasonal',
      'issues_get_common_issues',
      'issues_find_by_keyword',
      'customfield_get_location_values',
      'customfield_get_device_fields',
      'customfield_get_compliance_fields',
      'customfield_validate_value',
      'customfield_get_by_entity',
      'customfield_search_values',
    ];
    const names = new Set(router.listTools().map((tool) => tool.name));
    expect(removed).toHaveLength(40);
    expect(removed.filter((name) => names.has(name))).toEqual([]);
  });

  it('advertises the tools implemented for #98', () => {
    const added = [
      'user_search_agents',
      'asset_search_by_serial',
      'asset_get_favorites',
      'asset_get_by_storage',
      'location_get_room_details',
      'parts_get_details',
      'parts_check_stock',
      'parts_get_supplier_details',
      'parts_get_ipad_parts',
      'issues_get_type_details',
      'customfield_get_details',
      'customfield_get_type_details',
      'customfield_get_asset_values',
      'customfield_get_user_values',
      'customfield_get_options',
    ];
    const names = new Set(router.listTools().map((tool) => tool.name));
    expect(added.filter((name) => !names.has(name))).toEqual([]);
    // 159 before #98, minus the 40 removed (119); plus the 6 analytics tools registered for #112 (125);
    // minus the 16 team/PO tools whose routes 404 in production (#118).
    expect(names.size).toBe(109);
  });

  // #118: these routes return an empty 404 in production (the same as a made-up URL).
  const REMOVED_118 = [
    'team_get_agents',
    'team_get_tickets',
    'team_get_locations',
    'team_get_categories',
    'team_get_stats',
    'purchaseorder_get_pending',
    'purchaseorder_get_approved',
    'purchaseorder_get_completed',
    'purchaseorder_get_statuses',
    'purchaseorder_get_types',
    'purchaseorder_get_summary',
    'purchaseorder_get_items',
    'purchaseorder_get_parts',
    'purchaseorder_get_supplier',
    'purchaseorder_get_attachments',
    'purchaseorder_get_history',
  ];

  it('no longer advertises the 16 team/PO tools IIQ has no route for (#118)', () => {
    const names = new Set(router.listTools().map((tool) => tool.name));
    expect(REMOVED_118).toHaveLength(16);
    expect(REMOVED_118.filter((name) => names.has(name))).toEqual([]);
  });

  it.each(REMOVED_118)('%s is unknown to its module and calls nothing', async (name) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Items: [] });
      }),
    );
    const text = (await router.callTool(name, { teamId: TICKET, purchaseOrderId: TICKET })).content[0]?.text ?? '';
    const module = name.startsWith('team_') ? 'team' : 'purchase order';
    const result = await router.callTool(name, { teamId: TICKET, purchaseOrderId: TICKET });
    expect(text).toBe(`Error: Unknown ${module} tool: ${name}`);
    expect(result.isError).toBe(true);
    expect(paths).toEqual([]);
  });

  it('purchaseorder_get_all has no status filter and always lists /purchaseorders', async () => {
    const tool = router.listTools().find((t) => t.name === 'purchaseorder_get_all')!;
    expect(Object.keys((tool.inputSchema.properties ?? {}) as object)).not.toContain('status');
    const requests: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        requests.push(`${request.method} ${new URL(request.url).pathname}`);
        return HttpResponse.json({ Items: [], ItemCount: 0, Paging: { TotalRows: 0 } });
      }),
    );
    await router.callTool('purchaseorder_get_all', { status: 'pending' });
    expect(requests).toEqual(['GET /api/v1.0/purchaseorders']);
  });

  it('advertises the 6 analytics tools IIQ backs and none of the 5 it cannot (#112)', () => {
    const present = [
      'analytics_asset_audit_coverage',
      'analytics_asset_audit_status',
      'analytics_asset_verification_location',
      'analytics_asset_verification_type',
      'analytics_list_reports',
      'analytics_get_report',
    ];
    const removed = [
      'analytics_asset_audit_by_policy',
      'analytics_asset_audit_by_schedule',
      'analytics_dashboard_summary',
      'analytics_get_report_elements',
      'analytics_get_report_queries',
    ];
    const names = new Set(router.listTools().map((tool) => tool.name));
    expect(present.filter((name) => !names.has(name))).toEqual([]);
    expect(removed.filter((name) => names.has(name))).toEqual([]);
  });

  it('analytics_get_report rejects a traversal id without calling IIQ', async () => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Item: { Name: 'leaked' }, Items: [] });
      }),
    );
    const text = (await moduleCall('analytics_get_report', { reportId: '../users/me' })).content[0]?.text ?? '';
    expect(paths).toEqual([]);
    expect(text).toMatch(/must be a report GUID/);
    expect((await moduleCall('analytics_get_report', { reportId: '../users/me' })).isError).toBe(true);
  });

  it.each([
    ['asset_get_user_devices', { userId: '../users/me' }],
    ['asset_get_favorites', { userId: '../users/me' }],
    ['asset_get_by_room', { roomId: '../users/me' }],
    ['asset_get_history', { assetId: '../users/me' }],
    ['user_get_details', { userId: '../users/me' }],
    ['location_get_details', { locationId: '../users/me' }],
    ['parts_get_details', { partId: '../users/me' }],
    ['parts_check_stock', { partId: '../users/me' }],
    ['parts_get_supplier_details', { supplierId: '../users/me' }],
    ['issues_get_type_details', { typeId: '../users/me' }],
    ['customfield_get_details', { fieldId: '../users/me' }],
    ['customfield_get_type_details', { typeId: '../users/me' }],
    ['customfield_get_options', { fieldId: '../users/me' }],
    ['customfield_get_asset_values', { assetId: '../users/me' }],
    ['customfield_get_user_values', { userId: '../users/me' }],
    ['customfield_get_ticket_values', { ticketId: '../users/me' }],
  ])('%s encodes its id as one path segment (no ../ traversal)', async (name, args) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return new HttpResponse(null, { status: 404 });
      }),
    );
    await moduleCall(name, args);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => p.endsWith('/users/me'))).toEqual([]);
    expect(paths.some((p) => p.includes('..%2Fusers%2Fme'))).toBe(true);
  });

  // '.'/'..' survive encodeURIComponent and URL normalisation treats even %2E%2E as a dot segment,
  // so a dot-only id must be rejected before any request is made.
  it.each([
    ['parts_get_details', { partId: '..' }],
    ['parts_get_supplier_details', { supplierId: '.' }],
    ['asset_get_by_room', { roomId: '..' }],
    ['asset_find_by_tag', { assetTag: '..' }],
    ['asset_search_by_tag', { tagPattern: '.' }],
    ['user_get_details', { userId: '..' }],
    ['location_get_room_details', { roomId: '..' }],
    ['issues_get_type_details', { typeId: '..' }],
    ['customfield_get_details', { fieldId: '..' }],
    ['customfield_get_asset_values', { assetId: '.' }],
  ])('%s rejects a dot-only id without calling IIQ', async (name, args) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Item: { Name: 'leaked' }, Items: [{ Name: 'leaked' }] });
      }),
    );
    const text = (await moduleCall(name, args)).content[0]?.text ?? '';
    expect(paths).toEqual([]);
    expect(text).toMatch(/must be an ID/);
    expect(text).not.toContain('leaked');
  });

  // #116: each value a ticket tool interpolates into a URL path is its own segment, so each is
  // checked alone while the other args stay valid.
  it.each([
    ['ticket_get', { ticketId: '..' }],
    ['ticket_update_status', { ticketId: TICKET, status: '..' }],
    ['ticket_unassign', { ticketId: TICKET, unassignFrom: '..' }],
    ['ticket_mark_duplicate', { ticketId: TICKET, originalTicketId: '..' }],
    ['ticket_get_wizards_by_site', { siteId: '..' }],
    ['team_get', { teamId: '..' }],
    ['purchaseorder_get', { purchaseOrderId: '..' }],
    ['sla_get_ticket_status', { ticket_id: '..' }],
    ['notification_get_ticket_emails', { ticket_id: '..' }],
    ['notification_mark_read', { notification_id: '..' }],
  ])('%s rejects a dot-only path value %j without calling IIQ', async (name, args) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Item: { Name: 'leaked' }, Items: [] });
      }),
    );
    const text = (await moduleCall(name, args)).content[0]?.text ?? '';
    expect(paths).toEqual([]);
    expect(text).toMatch(/^Error: .*path segment/);
  });

  // Spec A (C2): through the router the same values stop at argument validation, before any handler runs.
  it.each([
    ['analytics_get_report', { reportId: '../users/me' }, 'reportId must be a GUID'],
    ['asset_get_history', { assetId: '../users/me' }, 'assetId must be a GUID'],
    ['customfield_get_ticket_values', { ticketId: '../users/me' }, 'ticketId must be a GUID'],
    ['parts_get_details', { partId: '..' }, 'partId must be a GUID'],
    ['user_get_details', { userId: '..' }, 'userId must be a GUID'],
    ['ticket_get', { ticketId: '..' }, 'ticketId must be a GUID'],
    ['ticket_mark_duplicate', { ticketId: TICKET, originalTicketId: '..' }, 'originalTicketId must be a GUID'],
    ['ticket_unassign', { ticketId: TICKET, unassignFrom: '..' }, 'unassignFrom must be one of '],
    ['sla_get_ticket_status', { ticket_id: '..' }, 'ticket_id must be a GUID'],
    ['notification_mark_read', { notification_id: '..' }, 'notification_id must be a GUID'],
  ])('router rejects %s %j before any request', async (name, args, issue) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Item: { Name: 'leaked' }, Items: [] });
      }),
    );
    const result = await router.callTool(name, args);
    expect(result.content[0].text).toMatch(
      new RegExp(`^Error: Invalid arguments for ${name}: .*${issue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
    );
    expect(result.isError).toBe(true);
    expect(paths).toEqual([]);
  });

  // Codex review: an overflowing JSON page index (1e400 -> Infinity) is refused with zero requests.
  it('router refuses a non-finite pageIndex before any request', async () => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Items: [] });
      }),
    );
    const result = await router.callTool('ticket_search', JSON.parse('{"pageIndex": 1e400}'));
    expect(result.content[0].text).toBe('Error: Invalid arguments for ticket_search: pageIndex must be number');
    expect(result.isError).toBe(true);
    expect(paths).toEqual([]);
  });

  // Non-GUID path values (asset tags) still pass validation; pathSegment() stops the dot-only ones.
  it.each([
    ['asset_find_by_tag', { assetTag: '..' }],
    ['asset_search_by_tag', { tagPattern: '.' }],
  ])('router still refuses a dot-only %s value without a request', async (name, args) => {
    const paths: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ Items: [] });
      }),
    );
    const result = await router.callTool(name, args);
    expect(result.isError).toBe(true);
    expect(paths).toEqual([]);
  });

  it.each([
    [
      'notification_query',
      'POST /api/v1.0/notifications?$p=0&$s=20 {"IncludeRead":true,"IncludeArchived":false,"IncludeUnarchived":true}',
    ],
    ['notification_get_unread', 'GET /api/v1.0/notifications/unread?$p=0&$s=20'],
    ['notification_get_unarchived', 'GET /api/v1.0/notifications/unarchived?$p=0&$s=20'],
  ])('%s with undefined args sends the first 20-row page', async (name, expected) => {
    const requests: string[] = [];
    server.use(
      http.all(`${BASE}/*`, async ({ request }) => {
        const url = new URL(request.url);
        const body = request.method === 'POST' ? ` ${JSON.stringify(await request.json())}` : '';
        requests.push(`${request.method} ${url.pathname}${decodeURIComponent(url.search)}${body}`);
        return HttpResponse.json({ Items: [], ItemCount: 0, Paging: { TotalRows: 0 } });
      }),
    );
    await router.callTool(name, undefined as unknown as Record<string, unknown>);
    expect(requests).toEqual([expected]);
  });

  it('advertises each tool name once', () => {
    const names = router.listTools().map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('rejects a name no route claims', async () => {
    await expect(router.callTool('nope_tool', {})).rejects.toThrow('Unknown tool: nope_tool');
  });

  it('passes an MCP {content} result through without re-encoding it', async () => {
    server.use(
      http.get(`${BASE}/parts`, () =>
        HttpResponse.json({
          Items: [],
          ItemCount: 0,
          Paging: { PageIndex: 0, PageCount: 0, PageSize: 50, TotalRows: 0 },
        }),
      ),
    );
    const result = await router.callTool('parts_get_all', {});
    expect(result.content).toEqual([{ type: 'text', text: 'No parts found in inventory.' }]);
  });

  it('passes SLA text through unchanged', async () => {
    server.use(http.get(`${BASE}/slas`, () => HttpResponse.json({ Items: [{ Name: 'Standard' }] })));
    const result = await router.callTool('sla_list', {});
    expect(result.content).toEqual([{ type: 'text', text: 'SLAs (1):\n\n• Standard' }]);
  });

  it('analytics tools use the client the router was built with', async () => {
    const request = vi.fn().mockResolvedValue({ ItemCount: 1, Items: [{ Name: 'Scan', Value: 2 }] });
    const injected = createToolRouter({ request } as unknown as IncidentIQClient);
    const text = (await injected.callTool('analytics_asset_verification_type', {})).content[0]?.text ?? '';
    expect(request).toHaveBeenCalledWith({ method: 'GET', url: '/analytics/assets/by-verification-type' });
    expect(text).toContain('• Scan: 2 assets (100.0%)');
  });
});

// Spec A criterion 4: isError is set exactly when a call failed, whatever the module and failure branch.
describe('isError', () => {
  const router = createToolRouter();
  const GUID = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const FAILURE_TEXT =
    /^(Error: |Failed to mark |Analytics endpoint not available|❌ Connection failed|Connection error|Unable to retrieve current user)|may not be available|\(IncidentIQ returned 500\)|\nElements: unavailable \(|^No report found for ID |Note: (\d+) of \2 issue names could not be read/;
  // Schema-valid values for every required field, so each call passes validation and reaches its handler
  // (a GUID for every boolean or enum would be refused by the router and never test the handler; Codex review).
  const valueFor = (prop: { type?: string; enum?: unknown[] }): unknown => {
    if (prop.enum) return prop.enum[0];
    if (prop.type === 'boolean') return false;
    if (prop.type === 'number') return 1;
    if (prop.type === 'array') return [GUID];
    return GUID;
  };
  const argsFor = (tool: { inputSchema: Record<string, unknown> }) => {
    const props = (tool.inputSchema.properties ?? {}) as Record<string, { type?: string; enum?: unknown[] }>;
    const required = (tool.inputSchema.required as string[] | undefined) ?? [];
    return Object.fromEntries(required.map((key) => [key, valueFor(props[key] ?? {})]));
  };

  // Lookups by tag or serial name one asset, and IIQ answers 404 for an asset with no spares (verified
  // 2026-11-07): a 404 there is a "none" answer, not a failed call.
  // Pinned copy of RECORD_LOOKUPS (src/tools/metadata.ts): the tools allowed a clean 404, and their ID argument.
  const RECORD_LOOKUP_ARGS: Record<string, { arg: string; path: string }> = {
    customfield_get_details: { arg: 'fieldId', path: 'custom-fields/' },
    customfield_get_type_details: { arg: 'typeId', path: 'custom-fields/types/' },
    customfield_get_options: { arg: 'fieldId', path: 'custom-fields/' },
    issues_get_type_details: { arg: 'typeId', path: 'issues/types/' },
    parts_get_details: { arg: 'partId', path: 'parts/' },
    parts_get_supplier_details: { arg: 'supplierId', path: 'parts/suppliers/' },
    parts_check_stock: { arg: 'partId', path: 'parts/' },
    location_get_details: { arg: 'locationId', path: 'locations/' },
    location_get_room_details: { arg: 'roomId', path: 'locations/rooms/' },
    user_get_details: { arg: 'userId', path: 'users/' },
  };
  it('pins the record lookups allowed a clean 404', () => {
    expect(RECORD_LOOKUPS).toEqual(RECORD_LOOKUP_ARGS);
  });
  const NONE_ON_404 = new Set([
    'asset_find_by_tag',
    'asset_search_by_tag',
    'asset_find_by_serial',
    'asset_search_by_serial',
    'asset_get_spares',
  ]);

  it.each([500, 404, 401])('flags every failed IIQ answer for every tool when IIQ answers %s', async (status) => {
    let requests = 0;
    let lastPath = '';
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        requests++;
        lastPath = new URL(request.url).pathname;
        return HttpResponse.json({ Message: 'nope' }, { status });
      }),
    );
    const wrong: string[] = [];
    const noRequest: string[] = [];
    let failures = 0;
    for (const tool of router.listTools()) {
      const before = requests;
      const result = await router.callTool(tool.name, argsFor(tool));
      const text = result.content.map((c) => c.text).join('\n');
      expect(text, tool.name).not.toMatch(/^Error: Invalid arguments/);
      // user_get_current needs a key whose token carries a user ID; the test key has none, so it answers
      // without a request (covered by its own tests).
      if (requests === before && tool.name !== 'user_get_current') noRequest.push(tool.name);
      // Codex review: the flag is asserted directly, not derived from the text. Every failed IIQ answer is a
      // failed call, except a 404 for a call that names one record by ID, which is a "not found" answer.
      // A clean 404 answer is allowed only for a pinned record lookup whose own record request failed.
      const lookup = RECORD_LOOKUP_ARGS[tool.name];
      const ownRecord =
        lookup !== undefined &&
        lastPath.toLowerCase() === `/api/v1.0/${lookup.path}${String(argsFor(tool)[lookup.arg])}`.toLowerCase();
      const namesRecord = ownRecord || NONE_ON_404.has(tool.name);
      const mustFail = tool.name !== 'user_get_current' && (status !== 404 || !namesRecord);
      if (result.isError === true) failures++;
      if (mustFail ? result.isError !== true : result.isError === true && !FAILURE_TEXT.test(text)) {
        wrong.push(`${tool.name}: ${text.slice(0, 60)}`);
      }
      if (result.isError !== true && FAILURE_TEXT.test(text))
        wrong.push(`${tool.name} (unflagged): ${text.slice(0, 60)}`);
    }
    expect(wrong).toEqual([]);
    expect(noRequest).toEqual([]);
    expect(failures).toBeGreaterThan(50);
  });

  // Codex review: a 404 is classified by the request that failed, not by the arguments.
  // The field's type has its own ID, except in the case where both share one.
  const TYPE_GUID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  it.each([
    ['parts_search with a supplier filter (GET /parts)', 'parts_search', { supplierId: GUID }, () => true],
    ['location_get_assets (POST /assets)', 'location_get_assets', { locationId: GUID }, () => true],
    [
      'customfield_get_ticket_values when only the follow-up types request fails',
      'customfield_get_ticket_values',
      { ticketId: GUID },
      (path: string) => path.endsWith('/custom-fields/types'),
    ],
    [
      'customfield_get_ticket_values when the values collection fails',
      'customfield_get_ticket_values',
      { ticketId: GUID },
      (path: string) => path.includes('/values/'),
    ],
    [
      'customfield_get_options when the field loads but its type request fails',
      'customfield_get_options',
      { fieldId: GUID },
      (path: string) => path.includes('/custom-fields/types/'),
    ],
    [
      'customfield_get_options when the field and its type share one ID',
      'customfield_get_options',
      { fieldId: TYPE_GUID },
      (path: string) => path.includes('/custom-fields/types/'),
    ],
  ])('flags a 404 on %s', async (_label, name, args, fails) => {
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        const path = new URL(request.url).pathname;
        return fails(path)
          ? HttpResponse.json({ Message: 'nope' }, { status: 404 })
          : HttpResponse.json({
              Item: { CustomFieldId: GUID, CustomFieldTypeId: TYPE_GUID, Name: 'Field' },
              Items: [{ CustomFieldId: GUID, CustomFieldTypeId: GUID, Value: 'x' }],
              ItemCount: 1,
            });
      }),
    );
    const result = await router.callTool(name, args);
    expect(result.isError, result.content[0].text).toBe(true);
  });

  // Codex review: a 404 that came after a redirect says nothing about the record, so it is flagged.
  it('flags a 404 reached through a redirect', async () => {
    server.use(
      http.get(
        `${BASE}/custom-fields/${GUID}`,
        () => new HttpResponse(null, { status: 302, headers: { Location: `${BASE}/elsewhere` } }),
      ),
      http.get(`${BASE}/elsewhere`, () => HttpResponse.json({ Message: 'nope' }, { status: 404 })),
    );
    const result = await router.callTool('customfield_get_details', { fieldId: GUID });
    expect(result).toEqual({ content: [{ type: 'text', text: 'Custom field or resource not found.' }], isError: true });
  });

  it.each([...NONE_ON_404])('flags a 404 reached through a redirect for %s', async (toolName) => {
    server.use(
      http.all(`${BASE}/*`, ({ request }) =>
        new URL(request.url).pathname.endsWith('/elsewhere')
          ? HttpResponse.json({ Message: 'nope' }, { status: 404 })
          : new HttpResponse(null, { status: 302, headers: { Location: `${BASE}/elsewhere` } }),
      ),
    );
    const tool = router.listTools().find((t) => t.name === toolName);
    const required = (tool?.inputSchema.required as string[] | undefined) ?? [];
    const result = await router.callTool(toolName, Object.fromEntries(required.map((key) => [key, 'TAG123'])));
    expect(result.isError).toBe(true);
  });

  // Codex review: the page-zero total re-read shares the search URL, so its 404 must not read as "none found".
  it.each([
    ['asset_search_by_tag', 'tagPattern', 'assettag/search'],
    ['asset_search_by_serial', 'serialPattern', 'serial/search'],
  ])('flags %s when the page-zero total lookup fails', async (toolName, arg, path) => {
    const pages: string[] = [];
    server.use(
      http.get(`${BASE}/assets/${path}/:pattern`, ({ request }) => {
        const page = new URL(request.url).searchParams.get('$p') ?? '';
        pages.push(page);
        return page === '0'
          ? HttpResponse.json({ Message: 'nope' }, { status: 404 })
          : HttpResponse.json({ Items: [] });
      }),
    );
    const result = await router.callTool(toolName, { [arg]: 'C1', pageIndex: 2 });
    expect(pages).toEqual(['2', '0']);
    expect(result.isError).toBe(true);
  });

  // Codex review: a fractional first-page index is page 0, so an empty answer needs no second request.
  it.each([
    ['asset_search_by_tag', 'tagPattern', 'assettag/search'],
    ['asset_search_by_serial', 'serialPattern', 'serial/search'],
  ])('%s reads a fractional first page once and answers it cleanly', async (toolName, arg, path) => {
    const pages: string[] = [];
    let calls = 0;
    server.use(
      http.get(`${BASE}/assets/${path}/:pattern`, ({ request }) => {
        pages.push(new URL(request.url).searchParams.get('$p') ?? '');
        return calls++ === 0
          ? HttpResponse.json({ Items: [] })
          : HttpResponse.json({ Message: 'nope' }, { status: 404 });
      }),
    );
    const result = await router.callTool(toolName, { [arg]: 'C1', pageIndex: 0.5 });
    expect(pages).toEqual(['0']);
    expect(result.isError).toBeUndefined();
  });

  // Codex review: location_get_assets sends its paging in the POST body, rounded like every other request.
  it('location_get_assets sends whole-number paging and reads an empty first page once', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${BASE}/assets`, async ({ request }) => {
        bodies.push(((await request.json()) as { Paging?: unknown }).Paging);
        return HttpResponse.json({ Items: [] });
      }),
    );
    const result = await router.callTool('location_get_assets', { locationId: GUID, pageIndex: 0.5, pageSize: 2.8 });
    expect(bodies).toEqual([{ PageIndex: 0, PageSize: 2 }]);
    expect(result).toEqual({ content: [{ type: 'text', text: 'No assets found at this location.' }] });
  });

  it('keeps a 404 on a one-record request a clean "not found" answer', async () => {
    server.use(http.all(`${BASE}/*`, () => HttpResponse.json({ Message: 'nope' }, { status: 404 })));
    const result = await router.callTool('customfield_get_details', { fieldId: GUID });
    expect(result).toEqual({ content: [{ type: 'text', text: 'Custom field or resource not found.' }] });
  });

  it('flags a failed test_connection and not a successful one', async () => {
    expect((await router.callTool('test_connection', {})).isError).toBeUndefined();
    server.use(http.all(`${BASE}/*`, () => HttpResponse.json({}, { status: 401 })));
    const failed = await router.callTool('test_connection', {});
    expect(failed.content[0].text).toMatch(/^❌ Connection failed/);
    expect(failed.isError).toBe(true);
  });

  it('flags a router-level throw', async () => {
    const injected = createToolRouter({
      request: vi.fn().mockRejectedValue(new Error('boom')),
    } as unknown as IncidentIQClient);
    const result = await injected.callTool('analytics_asset_verification_type', {});
    expect(result.content[0].text).toBe('Error: boom');
    expect(result.isError).toBe(true);
  });
});
