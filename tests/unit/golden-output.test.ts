/**
 * Golden output for every advertised tool (issue #116, Spec A).
 *
 * The tool-module refactor must not change what any tool prints or which requests it sends. Each case
 * calls one tool through the router with schema-valid args against a fixed IIQ-shaped body, and the
 * snapshot records its text plus every outbound `METHOD path?query`. The snapshot was recorded on
 * the code before the refactor; any change to it is a behaviour change, not a refresh.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { setupServer } from 'msw/node';
import { createToolRouter } from '../../src/router';

const GUID = '0f8fad5b-d9cb-469f-a165-70867728950e';

const ROW = {
  Name: 'Golden Row',
  TeamId: GUID,
  TeamName: 'Golden Team',
  UserId: GUID,
  FirstName: 'Gold',
  LastName: 'Row',
  Email: 'gold.row@example.org',
  AssetId: GUID,
  AssetTag: 'TAG-1',
  SerialNumber: 'SN-1',
  LocationId: GUID,
  LocationName: 'Golden School',
  TicketId: GUID,
  TicketNumber: 1001,
  Subject: 'Golden ticket',
  PartId: GUID,
  PartName: 'Golden Part',
  Quantity: 2,
  PurchaseOrderId: GUID,
  PurchaseOrderNumber: 'PO-1',
  CustomFieldId: GUID,
  CustomFieldTypeId: GUID,
  IssueTypeId: GUID,
  ReportId: GUID,
  Value: 3,
};

const BODY = {
  Item: ROW,
  Items: [ROW],
  ItemCount: 1,
  Paging: { TotalRows: 1, PageIndex: 0, PageSize: 1, PageCount: 1 },
};

// Values the schema does not constrain but the handler validates.
function stringFor(key: string): string {
  if (/email/i.test(key)) return 'gold.row@example.org';
  if (/date/i.test(key)) return '2026-01-01';
  if (/grade/i.test(key)) return '05';
  return GUID;
}

type Schema = { type?: string; enum?: unknown[]; items?: Schema };

function valueFor(key: string, schema: Schema): unknown {
  if (schema.enum?.length) return schema.enum[0];
  switch (schema.type) {
    case 'number':
    case 'integer':
      return 1;
    case 'boolean':
      return false;
    case 'array':
      return [valueFor(key, schema.items ?? { type: 'string' })];
    case 'object':
      return {};
    default:
      return stringFor(key);
  }
}

const router = createToolRouter();

const API = 'https://test.incidentiq.com/api/v1.0';
const paged = (rows: object[]) => ({
  Items: rows,
  ItemCount: rows.length,
  Paging: { TotalRows: rows.length, PageIndex: 0, PageCount: 1 },
});

// #118: realistic per-tool IIQ shapes for the modules that format their own text. Applied with
// server.use() inside record() and reset after it, so a fixture never reaches another tool's entry
// (/purchaseorders and /tickets/:id/sla are shared with parts and tickets). ROW/BODY stay unchanged.
const TEAMS = [
  {
    TeamId: GUID,
    TeamName: 'Golden Team',
    MembersCount: 6,
    Description: 'Chromebook depot',
    CreatedByName: 'Pat Admin',
    IsAssignable: true,
    CreatedDate: '2024-08-01T09:15:00',
  },
  {
    TeamId: `${GUID.slice(0, -1)}1`,
    TeamName: 'Sparse Team',
    MembersCount: 1,
    IsAssignable: false,
    CreatedDate: '2024-08-02T00:00:00',
  },
];
const TEAM_HANDLERS = [
  http.get(`${API}/teams/all`, () => HttpResponse.json(paged(TEAMS))),
  http.get(`${API}/teams/:id/members`, () =>
    HttpResponse.json(
      paged([
        {
          UserId: GUID,
          Name: 'Gold Row',
          Email: 'gold.row@example.org',
          LocationName: 'Golden School',
          Role: { Name: 'Agent' },
        },
        { UserId: `${GUID.slice(0, -1)}1`, Name: 'Sparse Member' },
      ]),
    ),
  ),
  http.get(`${API}/teams/:id`, () => HttpResponse.json({ Item: TEAMS[0] })),
];
const POS = [
  {
    PurchaseOrderId: GUID,
    PoNumber: 'PO-1',
    IsApproved: true,
    IsClosed: false,
    Budget: 5000,
    BudgetUsed: 1250.5,
    BudgetRemaining: 3749.5,
    Purchases: 4,
    PurchaseTotalCosts: 1250.5,
    Notes: 'Chromebook screens',
    CreatedByUser: { Name: 'Pat Admin' },
    CreatedDate: '2026-01-10T08:00:00',
  },
  {
    PurchaseOrderId: `${GUID.slice(0, -1)}1`,
    PoNumber: 'PO-2',
    IsApproved: false,
    IsClosed: false,
    Budget: 0,
    Purchases: 0,
    CreatedDate: '2026-02-03T00:00:00',
  },
];
// parts_get_orders also reads /purchaseorders but keeps the catch-all, so these apply to the PO tools only.
const PO_HANDLERS = [
  http.get(`${API}/purchaseorders`, () => HttpResponse.json(paged(POS))),
  http.get(`${API}/purchaseorders/:id`, () => HttpResponse.json({ Item: POS[0] })),
];
// The extra sla_get_ticket_status case asks for ticket ...950f, whose SLA record has fields.
const SLA_TICKET = `${GUID.slice(0, -1)}f`;
const SLA_HANDLERS = [
  http.get(`${API}/slas`, () =>
    HttpResponse.json(
      paged([
        { SlaId: GUID, Name: 'Standard', IsActive: true, Description: 'Business hours' },
        { SlaId: `${GUID.slice(0, -1)}1`, Name: 'Legacy', IsActive: false, Description: '' },
      ]),
    ),
  ),
  http.get(`${API}/metrics/types`, () => HttpResponse.json(paged([{ MetricTypeId: GUID, Name: 'Response' }]))),
  http.get(`${API}/metrics`, () =>
    HttpResponse.json(
      paged([
        { MetricId: GUID, Name: 'First response', Value: 4, Unit: 'hours', IsActive: true },
        { MetricId: `${GUID.slice(0, -1)}1`, Name: 'Resolution', Value: 0, IsActive: false },
      ]),
    ),
  ),
  http.get(`${API}/tickets/:id/sla`, ({ params }) =>
    HttpResponse.json(
      params.id === SLA_TICKET
        ? { Item: { TicketId: SLA_TICKET, SlaName: 'Standard', IsBreached: false } }
        : { Item: { TicketId: params.id } },
    ),
  ),
];
// "My Open Tickets" was one of the old invented suggestions: here it is a real returned view.
const ONE_VIEW = paged([
  { ViewId: GUID, Name: 'Golden View', PageSize: 25, Columns: [{ Field: 'Name' }], Filters: [] },
]);
const VIEW_HANDLERS = [
  http.get(`${API}/views`, () =>
    HttpResponse.json(
      paged([
        {
          ViewId: GUID,
          Name: 'My Open Tickets',
          ViewTypeId: 1,
          PageSize: 50,
          Sort: { Field: 'CreatedDate', Direction: 'Descending' },
          Filters: [{ Facet: 'status' }],
          Columns: [1, 2, 3, 4, 5, 6].map((n) => ({ Field: `Column${n}` })),
        },
        {
          ViewId: `${GUID.slice(0, -1)}1`,
          Name: 'N/A report',
          ViewTypeId: 1,
          PageSize: 25,
          Columns: [{ Field: 'A' }, { Field: 'B' }],
        },
      ]),
    ),
  ),
  http.get(`${API}/views/tickets`, () => HttpResponse.json(paged([]))),
  http.get(`${API}/views/assets`, () => HttpResponse.json(ONE_VIEW)),
  http.get(`${API}/views/users`, () => HttpResponse.json(ONE_VIEW)),
  http.get(`${API}/users/views`, () => HttpResponse.json(ONE_VIEW)),
];
const nid = (n: number) => `${GUID.slice(0, -2)}${String(n).padStart(2, '0')}`;
const pagedTotal = (rows: object[]) => ({ Items: rows, ItemCount: rows.length, Paging: { TotalRows: 653 } });
const NOTE_UNREAD = {
  NotificationType: 'TicketAssigned',
  Subject: 'Ticket assigned to you',
  Details: 'Room 12 projector',
  IsRead: false,
  CreatedDate: '2026-11-20T10:00:00',
  Attributes: { TicketNumber: 1042, TicketSubject: 'Projector flicker', StatusName: 'Open' },
};
const NOTE_READ = {
  NotificationType: 'TicketResolved',
  IsRead: true,
  CreatedDate: '2026-11-19T08:30:00',
  Attributes: { TicketNumber: 1041 },
};
// Unread rows are chosen by the decoded ($p, $s) pair; any other pair is a 500, so an unexpected request fails loudly.
const UNREAD_PAGES: Record<string, object[]> = {
  '0,20': [
    { ...NOTE_UNREAD, NotificationId: nid(10) },
    { ...NOTE_UNREAD, NotificationId: nid(11) },
  ],
  '1,25': [
    { ...NOTE_UNREAD, NotificationId: nid(25) },
    { ...NOTE_UNREAD, NotificationId: nid(26), Attributes: undefined },
  ],
};
const NOTIFICATION_HANDLERS = [
  http.get(`${API}/notifications/emails/for/ticket/:id`, () =>
    HttpResponse.json(
      pagedTotal([
        {
          EmailId: nid(1),
          Subject: 'Your ticket was updated',
          From: 'helpdesk@example.org',
          To: ['a@x.test', '  '],
          CreatedDate: '2026-11-21T09:00:00',
        },
        {
          EmailId: nid(2),
          Subject: 'Ticket resolved',
          From: 'helpdesk@example.org',
          To: 'b@x.test',
          CreatedDate: '2026-11-22T09:00:00',
        },
      ]),
    ),
  ),
  http.post(`${API}/notifications`, () =>
    HttpResponse.json(
      pagedTotal([
        { ...NOTE_UNREAD, NotificationId: nid(3) },
        { ...NOTE_READ, NotificationId: nid(4) },
      ]),
    ),
  ),
  http.get(`${API}/notifications/unarchived`, () =>
    HttpResponse.json(
      pagedTotal([
        { ...NOTE_UNREAD, NotificationId: nid(5) },
        { ...NOTE_READ, NotificationId: nid(6) },
      ]),
    ),
  ),
  http.get(`${API}/notifications/unread`, ({ request }) => {
    const url = new URL(request.url);
    const rows = UNREAD_PAGES[`${url.searchParams.get('$p')},${url.searchParams.get('$s')}`];
    return rows ? HttpResponse.json(pagedTotal(rows)) : new HttpResponse(null, { status: 500 });
  }),
];
// #118 D8: the no-SLA record IIQ returns, and a PO whose Purchases is the numeric count IIQ sends.
const TICKET_SLA_HANDLERS = [
  http.get(`${API}/tickets/:id/sla`, ({ params }) => HttpResponse.json({ Item: { TicketId: params.id } })),
];
const PARTS_ORDER_HANDLERS = [
  http.get(`${API}/purchaseorders`, () =>
    HttpResponse.json(
      paged([
        {
          PurchaseOrderId: GUID,
          PoNumber: 'PO-7',
          CreatedDate: '2026-03-04',
          PurchaseTotalCosts: 310.25,
          Purchases: 4,
          IsApproved: true,
          IsClosed: false,
        },
      ]),
    ),
  ),
];
const CASE_FIXTURES: Record<string, RequestHandler[]> = {
  ticket_get_sla: TICKET_SLA_HANDLERS,
  parts_get_orders: PARTS_ORDER_HANDLERS,
  notification_get_ticket_emails: NOTIFICATION_HANDLERS,
  notification_query: NOTIFICATION_HANDLERS,
  notification_get_unread: NOTIFICATION_HANDLERS,
  notification_get_unarchived: NOTIFICATION_HANDLERS,
  view_list_all: VIEW_HANDLERS,
  view_list_user: VIEW_HANDLERS,
  view_list_tickets: VIEW_HANDLERS,
  view_list_assets: VIEW_HANDLERS,
  view_list_users: VIEW_HANDLERS,
  sla_list: SLA_HANDLERS,
  sla_get_metrics: SLA_HANDLERS,
  sla_get_metric_types: SLA_HANDLERS,
  sla_get_ticket_status: SLA_HANDLERS,
  purchaseorder_get_all: PO_HANDLERS,
  purchaseorder_search: PO_HANDLERS,
  purchaseorder_get: PO_HANDLERS,
  team_get_all: TEAM_HANDLERS,
  team_search: TEAM_HANDLERS,
  team_get: TEAM_HANDLERS,
  team_get_members: TEAM_HANDLERS,
};

function argsFor(toolName: string): Record<string, unknown> {
  const tool = router.listTools().find((t) => t.name === toolName)!;
  const properties = (tool.inputSchema.properties ?? {}) as Record<string, Schema>;
  const required = (tool.inputSchema.required as string[] | undefined) ?? [];
  return Object.fromEntries(required.map((key) => [key, valueFor(key, properties[key] ?? {})]));
}

// Second calls for optional or branch path segments, so every URL-building branch runs once.
const EXTRA_CASES: [string, Record<string, unknown>][] = [
  ['ticket_unassign', { ticketId: GUID, unassignFrom: 'sla' }],
  ['ticket_unassign', { ticketId: GUID, unassignFrom: 'team' }],
  // Boolean args pick the endpoint; the generated args are always false, so record the true branch.
  ['ticket_set_urgency', { ticketId: GUID, isUrgent: true }],
  ['ticket_set_sensitivity', { ticketId: GUID, isSensitive: true }],
  ['ticket_confirm_issue', { ticketId: GUID, isConfirmed: true }],
  ['asset_get_favorites', { userId: GUID, includeAll: true }],
  ['sla_get_ticket_status', { ticket_id: `${GUID.slice(0, -1)}f` }],
  ['notification_get_unread', { pageIndex: 1, pageSize: 25 }],
];

// Notification writes report success only when IIQ answers `StatusCode: 200`, which BODY lacks.
const WRITE_SUCCESS_CASES: [string, Record<string, unknown>][] = [
  ['notification_mark_all_read', {}],
  ['notification_mark_read', { notification_id: GUID }],
];

// Spec A (C2, D11): invalid arguments stop at the router; each must record zero requests.
const INVALID_CASES: [string, Record<string, unknown>][] = [
  ['ticket_set_urgency', { ticketId: GUID, isUrgent: 'false' }],
  ['ticket_get', {}],
  ['ticket_get', { ticketId: 'not-a-guid' }],
  ['ticket_unassign', { ticketId: GUID, unassignFrom: 'nobody' }],
  ['ticket_search', { pageSize: 101 }],
];

const cases: [string, Record<string, unknown>][] = [
  ...router.listTools().map((tool): [string, Record<string, unknown>] => [tool.name, argsFor(tool.name)]),
  ...EXTRA_CASES,
  ...INVALID_CASES,
];

const requests: string[] = [];
// The user tools resolve role names through /sites/roles, so it must list the names they look up.
const ROLES = ['Student', 'Staff / Faculty', 'Agent'].map((Name, i) => ({ Name, RoleId: `${GUID.slice(0, -1)}${i}` }));
const server = setupServer(
  http.get('https://test.incidentiq.com/api/v1.0/sites/roles', () =>
    HttpResponse.json({
      Items: ROLES,
      ItemCount: ROLES.length,
      Paging: { TotalRows: ROLES.length, PageIndex: 0, PageSize: 100 },
    }),
  ),
  http.all('https://test.incidentiq.com/api/v1.0/*', () => HttpResponse.json(BODY)),
);
server.events.on('request:start', ({ request }) => {
  const url = new URL(request.url);
  const query = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  requests.push(`${request.method} ${url.pathname}${query.length ? `?${new URLSearchParams(query).toString()}` : ''}`);
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());

describe('golden tool output', () => {
  it('covers every advertised tool', () => {
    expect(new Set(cases.map(([name]) => name)).size).toBe(router.listTools().length);
  });

  it.each(cases)('%s %j', async (name, args) => {
    const { isError, ...result } = await record(name, args);
    if (INVALID_CASES.some(([n, a]) => n === name && a === args)) {
      expect(result.text).toMatch(new RegExp(`^Error: Invalid arguments for ${name}: `));
      expect(result.requests).toEqual([]);
    }
    expectNoRawJson(name, result.text);
    expectErrorFlag(name, result.text, isError);
    expect(result).toMatchSnapshot();
  });

  it.each(WRITE_SUCCESS_CASES)('%s %j when IIQ reports StatusCode 200', async (name, args) => {
    server.use(
      http.post('https://test.incidentiq.com/api/v1.0/notifications/*', () => HttpResponse.json({ StatusCode: 200 })),
    );
    try {
      const { isError, ...result } = await record(name, args);
      expectNoRawJson(name, result.text);
      expectErrorFlag(name, result.text, isError);
      expect(result).toMatchSnapshot();
    } finally {
      server.resetHandlers();
    }
  });
});

// #118 criterion 2: the 5 modules that used to print raw JSON must print readable text for every recorded case.
const TEXT_MODULES = /^(team_|purchaseorder_|sla_|view_|notification_)/;
function expectNoRawJson(name: string, text: string): void {
  if (!TEXT_MODULES.test(name)) return;
  expect(text.trim(), `${name} printed nothing`).not.toBe('');
  expect(text, `${name} failed`).not.toMatch(/^(Error:|THROWN:)/);
  expect(text.trimStart(), `${name} printed raw JSON`).not.toMatch(/^[{[]/);
  expect(text, `${name} printed [object Object]`).not.toContain('[object Object]');
  expect(text, `${name} printed undefined`).not.toMatch(/\bundefined\b/);
}

/**
 * Spec A criterion 4: `isError` is set exactly when the call failed. These are the failure texts the tools
 * print; "not found" answers are results, not failures. Checked beside the snapshot, which stays text-only.
 */
const FAILURE_TEXT =
  /^(Error: |Failed to mark |Analytics endpoint not available|Invalid email address|No user found for: |reportId must be a report GUID|Unable to retrieve current user)|may not be available|\(IncidentIQ returned 500\)|\nElements: unavailable \(|^No report found for ID |Note: (\d+) of \2 issue names could not be read/;
function expectErrorFlag(name: string, text: string, isError: boolean | undefined): void {
  expect(isError === true, `${name} isError`).toBe(FAILURE_TEXT.test(text));
}

async function record(
  name: string,
  args: Record<string, unknown>,
): Promise<{ text: string; requests: string[]; isError?: boolean }> {
  requests.length = 0;
  const fixtures = CASE_FIXTURES[name];
  if (fixtures) server.use(...fixtures);
  let text: string;
  let isError: boolean | undefined;
  try {
    const result = await router.callTool(name, args);
    text = result.content.map((c) => c.text).join('\n');
    isError = result.isError;
  } catch (error) {
    text = `THROWN: ${(error as Error).message}`;
  } finally {
    if (fixtures) server.resetHandlers();
  }
  return { text, requests: [...requests], isError };
}
