/**
 * Exact text for the modules that printed raw JSON before #118 (teams, purchase orders, SLAs, views,
 * notifications). Fixtures use live IIQ field names (probed 2026-11-27) and include missing, falsy,
 * blank and malformed values, so the Rendering rules in the Spec B plan are pinned exactly.
 */
import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { handleTeamTool } from '../../../src/tools/teams';
import { handlePurchaseOrderTool } from '../../../src/tools/purchaseorders';
import { formatTicketSla, handleSlaTool } from '../../../src/tools/slas';
import { handleViewTool } from '../../../src/tools/views';
import { handleNotificationTool } from '../../../src/tools/notifications';
import { testClient } from '../../helpers/client';

const BASE = 'https://test.incidentiq.com/api/v1.0';
const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const U1 = '33333333-3333-4333-8333-333333333333';
const U2 = '44444444-4444-4444-8444-444444444444';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const text = (result: { content: Array<{ text: string }> }) => result.content[0].text;
const page = (rows: object[], total = rows.length) => ({
  Items: rows,
  ItemCount: rows.length,
  Paging: { TotalRows: total },
});

const FULL_TEAM = {
  TeamId: T1,
  TeamName: 'Device Repair',
  MembersCount: 6,
  Description: 'Chromebook depot',
  CreatedByName: 'Pat Admin',
  IsAssignable: true,
  CreatedDate: '2024-08-01T09:15:00',
};
// No Description/CreatedByName, a blank-string description stand-in, one member, falsy flag, bad date.
const SPARSE_TEAM = {
  TeamId: T2,
  TeamName: 'Help Desk',
  MembersCount: 1,
  Description: '  ',
  IsAssignable: false,
  CreatedDate: '0',
};

describe('team tools', () => {
  it('team_get_all prints a count header, rows and the page footer', async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${BASE}/teams/all`, ({ request }) => {
        requests.push(new URL(request.url).search);
        return HttpResponse.json(page([FULL_TEAM, SPARSE_TEAM]));
      }),
    );
    expect(text(await handleTeamTool('team_get_all', {}, testClient()))).toBe(
      'Found 2 teams (showing 2):\n\n' +
        `• Device Repair — 6 members\n  Description: Chromebook depot\n  ID: ${T1}\n\n` +
        `• Help Desk — 1 member\n  ID: ${T2}\n\n` +
        'Page 1 of 1',
    );
    expect(requests).toEqual(['?$p=0&$s=100&$d=Descending']);
  });

  it('team_get_all omits a missing count and name, and says when there are no teams', async () => {
    server.use(http.get(`${BASE}/teams/all`, () => HttpResponse.json(page([{ TeamId: T1 }]))));
    expect(text(await handleTeamTool('team_get_all', undefined, testClient()))).toBe(
      `Found 1 teams (showing 1):\n\n• (unnamed)\n  ID: ${T1}\n\nPage 1 of 1`,
    );
    server.use(http.get(`${BASE}/teams/all`, () => HttpResponse.json(page([]))));
    expect(text(await handleTeamTool('team_get_all', {}, testClient()))).toBe('No teams found.');
  });

  it('team_get_all pages on the server and reports a page past the end', async () => {
    server.use(
      http.get(`${BASE}/teams/all`, ({ request }) => {
        const p = Number(new URL(request.url).searchParams.get('$p'));
        return HttpResponse.json(p === 0 ? page([FULL_TEAM], 3) : page([], 0));
      }),
    );
    expect(text(await handleTeamTool('team_get_all', { pageIndex: 5, pageSize: 1 }, testClient()))).toBe(
      'Page 6 is past the end: 3 teams match (3 pages).',
    );
  });

  it('team_get prints one line per present field', async () => {
    server.use(http.get(`${BASE}/teams/${T1}`, () => HttpResponse.json({ Item: FULL_TEAM })));
    expect(text(await handleTeamTool('team_get', { teamId: T1 }, testClient()))).toBe(
      'Team: Device Repair\nMembers: 6 | Assignable: Yes\nCreated: 2024-08-01 by Pat Admin\n' +
        `Description: Chromebook depot\nID: ${T1}`,
    );
  });

  it('team_get keeps falsy values and omits blank, missing and unparseable ones', async () => {
    server.use(http.get(`${BASE}/teams/${T2}`, () => HttpResponse.json({ Item: SPARSE_TEAM })));
    expect(text(await handleTeamTool('team_get', { teamId: T2 }, testClient()))).toBe(
      `Team: Help Desk\nMembers: 1 | Assignable: No\nID: ${T2}`,
    );
  });

  it('team_get says when IIQ returns no team', async () => {
    server.use(http.get(`${BASE}/teams/${T1}`, () => HttpResponse.json({ Item: null })));
    expect(text(await handleTeamTool('team_get', { teamId: T1 }, testClient()))).toBe(`Team ${T1} not found.`);
  });

  it('team_get_members lists name, role, email, location and ID only', async () => {
    server.use(
      http.get(`${BASE}/teams/${T1}/members`, () =>
        HttpResponse.json(
          page([
            {
              UserId: U1,
              Name: 'Ada Tech',
              Username: 'atech',
              Phone: '555-0100',
              Email: 'ada@example.org',
              LocationName: 'District Office',
              Role: { Name: 'Agent' },
              IsActive: true,
            },
            { UserId: U2, Name: 'Bo Helper', Email: '', Role: {} },
          ]),
        ),
      ),
    );
    expect(text(await handleTeamTool('team_get_members', { teamId: T1 }, testClient()))).toBe(
      'Team members (2):\n\n' +
        `• Ada Tech — Agent\n  Email: ada@example.org | Location: District Office\n  ID: ${U1}\n\n` +
        `• Bo Helper\n  ID: ${U2}`,
    );
  });

  it('team_get_members says when the team has no members', async () => {
    server.use(http.get(`${BASE}/teams/${T1}/members`, () => HttpResponse.json(page([]))));
    expect(text(await handleTeamTool('team_get_members', { teamId: T1 }, testClient()))).toBe(
      'No members found for this team.',
    );
  });
});

const P1 = '55555555-5555-4555-8555-555555555555';
const P2 = '66666666-6666-4666-8666-666666666666';
const FULL_PO = {
  PurchaseOrderId: P1,
  PoNumber: 'PO-2026-014',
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
};
// Falsy-but-present values print; blank notes, a missing creator and a missing PoNumber do not.
const SPARSE_PO = {
  PurchaseOrderId: P2,
  IsApproved: false,
  IsClosed: false,
  Budget: 0,
  Purchases: 0,
  Notes: '',
  CreatedDate: '2026-02-03T00:00:00',
};

describe('purchase order tools', () => {
  it('purchaseorder_get_all prints rows with budget, purchases and status words', async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${BASE}/purchaseorders`, ({ request }) => {
        requests.push(new URL(request.url).search);
        return HttpResponse.json(page([FULL_PO, SPARSE_PO]));
      }),
    );
    expect(text(await handlePurchaseOrderTool('purchaseorder_get_all', {}, testClient()))).toBe(
      'Found 2 purchase orders (showing 2):\n\n' +
        '• PO PO-2026-014 — Approved, Open\n  Budget: $5000 | Used: $1250.5 | Remaining: $3749.5\n' +
        `  Purchases: 4 | Total cost: $1250.5\n  Created: 2026-01-10 by Pat Admin\n  Notes: Chromebook screens\n  ID: ${P1}\n\n` +
        `• PO 66666666 — Not approved, Open\n  Budget: $0\n  Purchases: 0\n  Created: 2026-02-03\n  ID: ${P2}\n\n` +
        'Page 1 of 1',
    );
    expect(requests).toEqual(['?$p=0&$s=100&$d=Descending']);
  });

  it('purchaseorder_get_all falls back to (unnumbered) and drops a summary with no flags', async () => {
    server.use(http.get(`${BASE}/purchaseorders`, () => HttpResponse.json(page([{ CreatedDate: 'not a date' }]))));
    expect(text(await handlePurchaseOrderTool('purchaseorder_get_all', undefined, testClient()))).toBe(
      'Found 1 purchase orders (showing 1):\n\n• PO (unnumbered)\n\nPage 1 of 1',
    );
    server.use(http.get(`${BASE}/purchaseorders`, () => HttpResponse.json(page([]))));
    expect(text(await handlePurchaseOrderTool('purchaseorder_get_all', {}, testClient()))).toBe(
      'No purchase orders found.',
    );
  });

  it('purchaseorder_get prints the detail with a Status line', async () => {
    server.use(http.get(`${BASE}/purchaseorders/${P1}`, () => HttpResponse.json({ Item: FULL_PO })));
    expect(text(await handlePurchaseOrderTool('purchaseorder_get', { purchaseOrderId: P1 }, testClient()))).toBe(
      'Purchase order PO-2026-014\nStatus: Approved, Open\nBudget: $5000 | Used: $1250.5 | Remaining: $3749.5\n' +
        `Purchases: 4 | Total cost: $1250.5\nCreated: 2026-01-10 by Pat Admin\nNotes: Chromebook screens\nID: ${P1}`,
    );
  });

  it('purchaseorder_get omits an unparseable date', async () => {
    server.use(
      http.get(`${BASE}/purchaseorders/${P2}`, () =>
        HttpResponse.json({ Item: { ...SPARSE_PO, CreatedDate: 'not a date' } }),
      ),
    );
    expect(text(await handlePurchaseOrderTool('purchaseorder_get', { purchaseOrderId: P2 }, testClient()))).toBe(
      `Purchase order 66666666\nStatus: Not approved, Open\nBudget: $0\nPurchases: 0\nID: ${P2}`,
    );
  });

  it('purchaseorder_get says when IIQ returns no purchase order', async () => {
    server.use(http.get(`${BASE}/purchaseorders/${P1}`, () => HttpResponse.json({ Item: null })));
    expect(text(await handlePurchaseOrderTool('purchaseorder_get', { purchaseOrderId: P1 }, testClient()))).toBe(
      `Purchase order ${P1} not found.`,
    );
  });
});

describe('formatTicketSla (D2)', () => {
  const TICKET = '77777777-7777-4777-8777-777777777777';
  it.each([
    ['null', null],
    ['TicketId only', { TicketId: TICKET }],
    ['whitespace and object-only metadata', { TicketId: TICKET, SlaName: '   ', Policy: { Name: 'x' }, Steps: [1] }],
  ])('says no SLA is assigned for %s', (_label, record) => {
    expect(text(formatTicketSla(TICKET, record as Record<string, unknown> | null))).toBe(
      `No SLA assigned to ticket ${TICKET}.`,
    );
  });

  it('lists present scalar fields sorted by key, keeping false and 0', () => {
    expect(
      text(
        formatTicketSla(TICKET, { TicketId: TICKET, SlaName: 'Standard', IsBreached: false, MinutesLeft: 0, Meta: {} }),
      ),
    ).toBe(`SLA for ticket ${TICKET}:\nIsBreached: false\nMinutesLeft: 0\nSlaName: Standard`);
  });
});

describe('SLA tools', () => {
  const S1 = '88888888-8888-4888-8888-888888888888';
  const S2 = '99999999-9999-4999-8999-999999999999';
  const TICKET = '77777777-7777-4777-8777-777777777777';

  it('sla_list prints active state, description and ID', async () => {
    server.use(
      http.get(`${BASE}/slas`, () =>
        HttpResponse.json(
          page([
            { SlaId: S1, Name: 'Standard', IsActive: true, Description: 'Business hours' },
            { SlaId: S2, Name: 'Legacy', IsActive: false, Description: ' ' },
          ]),
        ),
      ),
    );
    expect(text(await handleSlaTool('sla_list', {}, testClient()))).toBe(
      `SLAs (2):\n\n• Standard — Active\n  Description: Business hours\n  ID: ${S1}\n\n• Legacy — Inactive\n  ID: ${S2}`,
    );
    server.use(http.get(`${BASE}/slas`, () => HttpResponse.json(page([]))));
    expect(text(await handleSlaTool('sla_list', undefined, testClient()))).toBe('No SLAs configured.');
  });

  it('sla_get_metrics prints value and unit only when IIQ sent them', async () => {
    server.use(
      http.get(`${BASE}/metrics`, () =>
        HttpResponse.json(
          page([
            { MetricId: S1, Name: 'First response', Value: 4, Unit: 'hours' },
            { MetricId: S2, Name: 'Resolution', Value: 0 },
            { Name: 'Unit only', Value: 'n/a', Unit: 'days' },
            { Name: 'Neither', Unit: ' ' },
          ]),
        ),
      ),
    );
    expect(text(await handleSlaTool('sla_get_metrics', {}, testClient()))).toBe(
      `SLA metrics (4):\n\n• First response — 4 hours\n  ID: ${S1}\n\n• Resolution — 0\n  ID: ${S2}\n\n• Unit only — days\n\n• Neither`,
    );
    server.use(http.get(`${BASE}/metrics`, () => HttpResponse.json(page([]))));
    expect(text(await handleSlaTool('sla_get_metrics', {}, testClient()))).toBe('No SLA metrics found.');
  });

  it('sla_get_metric_types prints names and IDs', async () => {
    server.use(
      http.get(`${BASE}/metrics/types`, () => HttpResponse.json(page([{ MetricTypeId: S1, Name: 'Response' }, {}]))),
    );
    expect(text(await handleSlaTool('sla_get_metric_types', {}, testClient()))).toBe(
      `SLA metric types (2):\n\n• Response\n  ID: ${S1}\n\n• (unnamed)`,
    );
    server.use(http.get(`${BASE}/metrics/types`, () => HttpResponse.json(page([]))));
    expect(text(await handleSlaTool('sla_get_metric_types', {}, testClient()))).toBe('No SLA metric types found.');
  });

  it('sla_get_ticket_status reports no SLA for the TicketId-only record IIQ returns', async () => {
    server.use(http.get(`${BASE}/tickets/${TICKET}/sla`, () => HttpResponse.json({ Item: { TicketId: TICKET } })));
    expect(text(await handleSlaTool('sla_get_ticket_status', { ticket_id: TICKET }, testClient()))).toBe(
      `No SLA assigned to ticket ${TICKET}.`,
    );
  });

  it('sla_get_ticket_status lists the SLA fields when IIQ sends them', async () => {
    server.use(
      http.get(`${BASE}/tickets/${TICKET}/sla`, () =>
        HttpResponse.json({ Item: { TicketId: TICKET, SlaName: 'Standard', IsBreached: false } }),
      ),
    );
    expect(text(await handleSlaTool('sla_get_ticket_status', { ticket_id: TICKET }, testClient()))).toBe(
      `SLA for ticket ${TICKET}:\nIsBreached: false\nSlaName: Standard`,
    );
  });

  it('sla_get_ticket_status still requires ticket_id', async () => {
    expect(text(await handleSlaTool('sla_get_ticket_status', {}, testClient()))).toBe('Error: ticket_id is required');
  });
});

describe('view tools', () => {
  const V1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const V2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const ROUTES: Array<[string, string, string, string]> = [
    ['view_list_all', '/views', 'Views', 'No views configured.'],
    ['view_list_user', '/users/views', 'Your views', 'No views saved for you.'],
    ['view_list_tickets', '/views/tickets', 'Ticket views', 'No ticket views configured.'],
    ['view_list_assets', '/views/assets', 'Asset views', 'No asset views configured.'],
    ['view_list_users', '/views/users', 'User views', 'No user views configured.'],
  ];

  it('view_list_all prints only the views IIQ returned, with column, filter, page-size and sort details', async () => {
    server.use(
      http.get(`${BASE}/views`, () =>
        HttpResponse.json(
          page([
            {
              ViewId: V1,
              Name: 'My Open Tickets',
              ViewTypeId: 1,
              PageSize: 50,
              Sort: { Field: 'CreatedDate', Direction: 'Descending' },
              Filters: [{ Facet: 'status' }],
              Columns: [1, 2, 3, 4, 5, 6].map((n) => ({ Field: `C${n}` })),
            },
            { ViewId: V2, Name: 'N/A report', PageSize: 25, Columns: [{ Field: 'A' }] },
            { Name: 'Sorted only', Sort: { Field: 'Name' } },
          ]),
        ),
      ),
    );
    expect(text(await handleViewTool('view_list_all', {}, testClient()))).toBe(
      'Views (3):\n\n' +
        `• My Open Tickets — 6 columns, 1 filter, 50 rows/page\n  Sort: CreatedDate Descending\n  ID: ${V1}\n\n` +
        `• N/A report — 1 column, 25 rows/page\n  ID: ${V2}\n\n` +
        '• Sorted only\n  Sort: Name',
    );
  });

  it.each(ROUTES)('%s lists its own route under its own title', async (name, route, title) => {
    server.use(
      http.get(`${BASE}${route}`, () => HttpResponse.json(page([{ ViewId: V1, Name: 'Only view', Filters: [] }]))),
    );
    expect(text(await handleViewTool(name, {}, testClient()))).toBe(
      `${title} (1):\n\n• Only view — 0 filters\n  ID: ${V1}`,
    );
  });

  it.each(ROUTES)('%s prints its empty text and no suggested views', async (name, route, _title, empty) => {
    server.use(http.get(`${BASE}${route}`, () => HttpResponse.json(page([]))));
    expect(text(await handleViewTool(name, undefined, testClient()))).toBe(empty);
  });
});

describe('notification tools', () => {
  const N = (n: number) => `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;
  const TICKET = '77777777-7777-4777-8777-777777777777';
  const UNREAD = {
    NotificationId: N(1),
    NotificationType: 'TicketAssigned',
    Subject: 'Ticket assigned to you',
    Details: 'Room 12 projector',
    IsRead: false,
    IsArchived: false,
    CreatedDate: '2026-11-20T10:00:00',
    Attributes: { TicketNumber: 1042, TicketSubject: 'Projector flicker', StatusName: 'Open' },
  };
  const READ = {
    NotificationId: N(2),
    NotificationType: 'TicketResolved',
    Subject: ' ',
    IsRead: true,
    CreatedDate: 'garbage',
    Attributes: { TicketNumber: 1043 },
  };

  it('notification_get_unread pages with $p/$s and shows the server total', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${BASE}/notifications/unread`, ({ request }) => {
        const url = new URL(request.url);
        const p = url.searchParams.get('$p');
        seen.push(`${p},${url.searchParams.get('$s')}`);
        const rows =
          p === '1'
            ? [
                { ...UNREAD, NotificationId: N(26) },
                { ...UNREAD, NotificationId: N(27), Attributes: undefined },
              ]
            : [UNREAD];
        return HttpResponse.json(page(rows, 653));
      }),
    );
    expect(
      text(await handleNotificationTool('notification_get_unread', { pageIndex: 1, pageSize: 25 }, testClient())),
    ).toBe(
      'Found 653 notifications (showing 2):\n\n' +
        '• [Unread] Ticket assigned to you — 2026-11-20\n  Ticket #1042: Projector flicker (Open)\n  Details: Room 12 projector\n' +
        `  ID: ${N(26)}\n\n` +
        `• [Unread] Ticket assigned to you — 2026-11-20\n  Details: Room 12 projector\n  ID: ${N(27)}\n\n` +
        'Page 2 of 27',
    );
    expect(seen).toEqual(['1,25']);
  });

  it('notification_query marks only unread rows and falls back to the type for a blank subject', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${BASE}/notifications`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(page([UNREAD, READ], 2));
      }),
    );
    expect(text(await handleNotificationTool('notification_query', { include_read: false }, testClient()))).toBe(
      'Found 2 notifications (showing 2):\n\n' +
        '• [Unread] Ticket assigned to you — 2026-11-20\n  Ticket #1042: Projector flicker (Open)\n  Details: Room 12 projector\n' +
        `  ID: ${N(1)}\n\n` +
        `• TicketResolved\n  Ticket #1043\n  ID: ${N(2)}\n\n` +
        'Page 1 of 1',
    );
    expect(bodies).toEqual([{ IncludeRead: false, IncludeArchived: false, IncludeUnarchived: true }]);
  });

  it('notification_query re-reads page 0 for the total when IIQ reports 0 past the end', async () => {
    const seen: Array<{ p: string | null; s: string | null; body: unknown }> = [];
    server.use(
      http.post(`${BASE}/notifications`, async ({ request }) => {
        const url = new URL(request.url);
        const p = url.searchParams.get('$p');
        seen.push({ p, s: url.searchParams.get('$s'), body: await request.json() });
        return HttpResponse.json(
          p === '3' ? { Items: [], ItemCount: 0, Paging: { TotalRows: 0 } } : page([UNREAD, READ], 40),
        );
      }),
    );
    expect(
      text(
        await handleNotificationTool(
          'notification_query',
          { include_archived: true, pageIndex: 3, pageSize: 25 },
          testClient(),
        ),
      ),
    ).toBe('Page 4 is past the end: 40 notifications match (2 pages).');
    const filters = { IncludeRead: true, IncludeArchived: true, IncludeUnarchived: true };
    expect(seen).toEqual([
      { p: '3', s: '25', body: filters },
      { p: '0', s: '25', body: filters },
    ]);
  });

  it.each([
    ['notification_query', 'post', '/notifications', 'No notifications found.'],
    ['notification_get_unread', 'get', '/notifications/unread', 'No unread notifications.'],
    ['notification_get_unarchived', 'get', '/notifications/unarchived', 'No unarchived notifications.'],
  ] as const)('%s prints its empty text', async (name, method, route, empty) => {
    server.use(http[method](`${BASE}${route}`, () => HttpResponse.json(page([]))));
    expect(text(await handleNotificationTool(name, {}, testClient()))).toBe(empty);
  });

  it('notification_get_unarchived renders a row with no subject, type or date', async () => {
    server.use(
      http.get(`${BASE}/notifications/unarchived`, () =>
        HttpResponse.json(page([{ NotificationId: N(3), Details: '' }])),
      ),
    );
    expect(text(await handleNotificationTool('notification_get_unarchived', {}, testClient()))).toBe(
      `Found 1 notifications (showing 1):\n\n• (no subject)\n  ID: ${N(3)}\n\nPage 1 of 1`,
    );
  });

  it('notification_get_ticket_emails joins array recipients and drops a non-array To', async () => {
    server.use(
      http.get(`${BASE}/notifications/emails/for/ticket/${TICKET}`, () =>
        HttpResponse.json(
          page([
            {
              EmailId: N(4),
              Subject: 'Your ticket was updated',
              From: 'helpdesk@example.org',
              To: ['a@x.test', '  ', 'b@x.test'],
              CreatedDate: '2026-11-21T09:00:00',
            },
            { EmailId: N(5), From: '', To: 'c@x.test', CreatedDate: '2026-02-30' },
          ]),
        ),
      ),
    );
    expect(
      text(await handleNotificationTool('notification_get_ticket_emails', { ticket_id: TICKET }, testClient())),
    ).toBe(
      `Emails for ticket ${TICKET} (2):\n\n` +
        `• Your ticket was updated — 2026-11-21\n  From: helpdesk@example.org | To: a@x.test, b@x.test\n  ID: ${N(4)}\n\n` +
        `• (no subject)\n  ID: ${N(5)}`,
    );
    server.use(http.get(`${BASE}/notifications/emails/for/ticket/${TICKET}`, () => HttpResponse.json(page([]))));
    expect(
      text(await handleNotificationTool('notification_get_ticket_emails', { ticket_id: TICKET }, testClient())),
    ).toBe(`No emails found for ticket ${TICKET}.`);
  });

  it.each([
    [
      'notification_mark_all_read',
      {},
      '/notifications/all-read',
      'All notifications marked as read.',
      'Failed to mark notifications as read.',
    ],
    [
      'notification_mark_read',
      { notification_id: N(6) },
      `/notifications/${N(6)}/read`,
      `Notification ${N(6)} marked as read.`,
      `Failed to mark notification ${N(6)} as read.`,
    ],
  ])('%s reports success only for StatusCode 200', async (name, args, route, ok, failed) => {
    server.use(http.post(`${BASE}${route}`, () => HttpResponse.json({ StatusCode: 200 })));
    expect(text(await handleNotificationTool(name, args, testClient()))).toBe(ok);
    server.use(http.post(`${BASE}${route}`, () => HttpResponse.json({ StatusCode: 400 })));
    expect(text(await handleNotificationTool(name, args, testClient()))).toBe(failed);
  });
});

// Codex review (#118): every paged notification list must render the requested later page, not only unread.
describe('notification lists render a successful later page', () => {
  const N = (n: number) => `dddddddd-dddd-4ddd-8ddd-${String(n).padStart(12, '0')}`;
  it.each([
    ['notification_query', 'post', '/notifications', { include_read: false }],
    ['notification_get_unarchived', 'get', '/notifications/unarchived', {}],
  ] as const)('%s returns the rows of the requested page', async (name, method, route, filters) => {
    const seen: Array<{ p: string | null; s: string | null; body?: unknown }> = [];
    server.use(
      http[method](`${BASE}${route}`, async ({ request }) => {
        const url = new URL(request.url);
        const p = url.searchParams.get('$p');
        seen.push({ p, s: url.searchParams.get('$s'), ...(method === 'post' ? { body: await request.json() } : {}) });
        const ids = p === '2' ? [21, 22] : [1, 2];
        return HttpResponse.json(
          page(
            ids.map((n) => ({ NotificationId: N(n), Subject: `Row ${n}`, IsRead: true })),
            50,
          ),
        );
      }),
    );
    expect(text(await handleNotificationTool(name, { ...filters, pageIndex: 2, pageSize: 10 }, testClient()))).toBe(
      `Found 50 notifications (showing 2):\n\n• Row 21\n  ID: ${N(21)}\n\n• Row 22\n  ID: ${N(22)}\n\nPage 3 of 5`,
    );
    expect(seen).toEqual([
      {
        p: '2',
        s: '10',
        ...(method === 'post' ? { body: { IncludeRead: false, IncludeArchived: false, IncludeUnarchived: true } } : {}),
      },
    ]);
  });
});
