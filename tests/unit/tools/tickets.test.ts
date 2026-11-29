import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest';
import { handleTicketTool, ticketTools } from '../../../src/tools/tickets';
import { testClient } from '../../helpers/client';
import { server } from '../../mocks/server';
import { http, HttpResponse } from 'msw';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Ticket Tools', () => {
  describe('Tool Definitions', () => {
    it('should define all expected ticket tools', () => {
      const toolNames = ticketTools.map((t) => t.name);

      // Should have all ticket tools available
      expect(toolNames).toContain('ticket_get_wizards');
      expect(toolNames).toContain('ticket_get_wizards_by_site');
      expect(toolNames).toContain('ticket_search');
      expect(toolNames).toContain('ticket_get_statuses');
      expect(toolNames).toContain('ticket_get_priorities');
      expect(toolNames.length).toBeGreaterThan(10);
    });

    it('should have proper input schemas', () => {
      const wizardsBySite = ticketTools.find((t) => t.name === 'ticket_get_wizards_by_site');

      expect(wizardsBySite?.inputSchema.properties).toHaveProperty('siteId');
      expect(wizardsBySite?.inputSchema.required).toContain('siteId');
    });
  });

  describe('handleTicketTool', () => {
    describe('ticket_get_wizards', () => {
      it('should retrieve available ticket wizards', async () => {
        const result = await handleTicketTool('ticket_get_wizards', {}, testClient());

        expect(result.content[0].type).toBe('text');
        expect(result.content[0].text).toContain('Available Ticket Wizards');
        expect(result.content[0].text).toContain('General Support Request');
        expect(result.content[0].text).toContain('Device Issue');
      });

      it('should handle empty wizard list', async () => {
        // Mock handler will return empty array if specific query param is passed
        const result = await handleTicketTool('ticket_get_wizards', { empty: true }, testClient());

        // The actual result depends on the mock handler
        expect(result.content[0].type).toBe('text');
      });
    });

    describe('ticket_get_wizards_by_site', () => {
      it('should retrieve wizards for a specific site', async () => {
        const result = await handleTicketTool(
          'ticket_get_wizards_by_site',
          {
            siteId: 'site-1',
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
        expect(result.content[0].text).toContain('Ticket Wizards for Site');
        expect(result.content[0].text).toContain('General Support Request');
      });

      it('should handle invalid site ID', async () => {
        const result = await handleTicketTool(
          'ticket_get_wizards_by_site',
          {
            siteId: 'invalid-site',
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
        // Either shows no wizards or error message
        expect(result.content[0].text).toBeDefined();
      });
    });

    describe('Other Ticket Tools', () => {
      it('should handle ticket_search', async () => {
        const result = await handleTicketTool('ticket_search', { searchText: 'test' }, testClient());
        expect(result.content[0].text).toBeDefined();
      });

      it('should handle ticket_get_statuses', async () => {
        const result = await handleTicketTool('ticket_get_statuses', {}, testClient());
        expect(result.content[0].text).toBeDefined();
        // Either shows statuses or "No ticket statuses found"
      });

      it('lists status ids usable as ticket_search statusIds (TicketStatusTypeId)', async () => {
        server.use(
          http.get('https://test.incidentiq.com/api/v1.0/tickets/statuses', () =>
            HttpResponse.json({
              ItemCount: 1,
              Items: [
                { TicketStatusTypeId: 'st-guid-1', StatusName: 'Open', StepName: 'Awaiting Agent', IsClosed: false },
              ],
            }),
          ),
        );
        const text = (await handleTicketTool('ticket_get_statuses', {}, testClient())).content[0].text as string;
        expect(text).toContain('Awaiting Agent (Open)');
        expect(text).toContain('ID: st-guid-1');
        expect(text).not.toContain('undefined');
      });

      it('should handle ticket_get_priorities', async () => {
        const result = await handleTicketTool('ticket_get_priorities', {}, testClient());
        expect(result.content[0].text).toBeDefined();
        // Either shows priorities or "No ticket priorities found"
      });

      it('should handle ticket_get_categories gracefully', async () => {
        const result = await handleTicketTool('ticket_get_categories', {}, testClient());
        expect(result.content[0].text).toContain('Unknown ticket tool');
      });
    });

    describe('ticket_get', () => {
      const ticketId = '9a1b2c3d-0000-4000-8000-000000000001';

      // Shaped like IIQ's real GET /tickets/{TicketId} response (ItemGetResponseOfTicket):
      // the ticket sits under `Item`, with nested user/step/location objects.
      const realEnvelope = {
        RequestDate: '2026-11-05T16:00:00Z',
        ExecutionTime: 42,
        StatusCode: 200,
        ProcessId: 'proc-1',
        Properties: {},
        Item: {
          TicketId: ticketId,
          TicketNumber: '104233',
          Subject: 'Chromebook screen cracked',
          IssueDescription: 'Student dropped device in hallway.',
          CreatedDate: '2026-11-04T15:30:00Z',
          WorkflowStep: { StepName: 'In Progress', StatusName: 'Open' },
          PriorityLevel: { Name: 'High' },
          For: { UserId: 'u-1', Name: 'Jordan Rivera' },
          AssignedToUser: { UserId: 'u-2', Name: 'Alex Kim' },
          AssignedToTeam: { TeamName: 'Tier 1 Support' },
          Location: { Name: 'Highline High School' },
          IsUrgent: true,
          HasSensitiveInformation: false,
        },
      };

      it('reads the ticket from the Item envelope and maps nested fields', async () => {
        server.use(
          http.get('https://test.incidentiq.com/api/v1.0/tickets/:ticketId', () => HttpResponse.json(realEnvelope)),
        );

        const text = (await handleTicketTool('ticket_get', { ticketId }, testClient())).content[0].text;

        expect(text).not.toContain('undefined');
        expect(text).toContain('Ticket #104233');
        expect(text).toContain('Subject: Chromebook screen cracked');
        expect(text).toContain('Status: In Progress');
        expect(text).toContain('Priority: High');
        expect(text).toContain('Created: 2026-11-04T15:30:00Z');
        expect(text).toContain('Description: Student dropped device in hallway.');
        expect(text).toContain('Requestor: Jordan Rivera');
        expect(text).toContain('Assigned To: Alex Kim (Tier 1 Support)');
        expect(text).toContain('Location: Highline High School');
        expect(text).toContain('Urgent: Yes');
        expect(text).toContain('Sensitive: No');
        expect(text).toContain(`ID: ${ticketId}`);
      });

      it('falls back to defaults when optional nested fields are absent', async () => {
        server.use(
          http.get('https://test.incidentiq.com/api/v1.0/tickets/:ticketId', () =>
            HttpResponse.json({
              Item: { TicketId: ticketId, TicketNumber: '7', Subject: 'Bare ticket', CreatedDate: '2026-11-01' },
            }),
          ),
        );

        const text = (await handleTicketTool('ticket_get', { ticketId }, testClient())).content[0].text;

        expect(text).not.toContain('undefined');
        expect(text).toContain('Status: Unknown');
        expect(text).toContain('Priority: Normal');
        expect(text).toContain('Requestor: Unknown');
        expect(text).toContain('Assigned To: Unassigned');
        expect(text).toContain('Location: Not specified');
      });

      it('reports not found when the envelope has no Item', async () => {
        server.use(
          http.get('https://test.incidentiq.com/api/v1.0/tickets/:ticketId', () =>
            HttpResponse.json({ StatusCode: 200, Item: null }),
          ),
        );

        const text = (await handleTicketTool('ticket_get', { ticketId }, testClient())).content[0].text;

        expect(text).toBe('Ticket not found.');
      });
    });

    describe('Error Handling', () => {
      it('should handle unknown tool gracefully', async () => {
        const result = await handleTicketTool('invalid_tool', {}, testClient());

        expect(result.content[0].text).toContain('Error');
        expect(result.content[0].text).toContain('Unknown ticket tool');
      });

      it('should handle API errors gracefully', async () => {
        // This would need a mock handler that throws an error
        // The implementation should catch and return a friendly error message
        const result = await handleTicketTool(
          'ticket_get_wizards',
          {
            triggerError: true, // Special flag for mock to trigger error
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
        // Should handle error gracefully
      });
    });
  });
});

describe('ticket_search facet filtering', () => {
  const BASE = 'https://test.incidentiq.com/api/v1.0';

  function mkTicket(suffix: string, statusId: string, agentId: string, subject = `Subject ${suffix}`) {
    return {
      TicketId: `tk-${suffix}`,
      TicketNumber: 1000 + Number(suffix),
      Subject: subject,
      // Live list items carry status only on WorkflowStep (no top-level StatusId), verified 2026-11-06.
      WorkflowStep: { StatusId: statusId, StatusName: `Status ${statusId}`, StepName: `Step ${statusId}` },
      AssignedToId: agentId,
      CreatedDate: '2024-01-01T00:00:00Z',
    };
  }

  it('combines status + agent (AND across facets), filters status client-side, never sends status server-side', async () => {
    let capturedFilters: Array<{ Facet: string; Id: string }> | undefined;
    const dataset = [mkTicket('1', 's1', 'agent-1'), mkTicket('2', 's2', 'agent-1'), mkTicket('3', 's1', 'agent-9')];
    server.use(
      http.post(`${BASE}/tickets`, async ({ request }) => {
        const body = (await request.json()) as { Filters?: Array<{ Facet: string; Id: string }> };
        capturedFilters = body.Filters;
        const agentIds = (body.Filters ?? []).filter((f) => f.Facet === 'agent').map((f) => f.Id);
        const items = dataset.filter((t) => agentIds.length === 0 || agentIds.includes(t.AssignedToId));
        return HttpResponse.json({
          Items: items,
          ItemCount: items.length,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 100 },
        });
      }),
    );

    const result = await handleTicketTool('ticket_search', { statusIds: ['s1'], agentIds: ['agent-1'] }, testClient());
    const text = result.content[0].text as string;
    expect(text).toContain('ID: tk-1');
    expect(text).not.toContain('ID: tk-2');
    expect(text).not.toContain('ID: tk-3');
    expect(capturedFilters).toEqual([{ Facet: 'agent', Id: 'agent-1' }]);
  });

  it('matches multiple values within a facet as OR', async () => {
    const dataset = [mkTicket('1', 's1', 'a'), mkTicket('2', 's2', 'a'), mkTicket('3', 's3', 'a')];
    server.use(
      http.post(`${BASE}/tickets`, () =>
        HttpResponse.json({
          Items: dataset,
          ItemCount: dataset.length,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 100 },
        }),
      ),
    );
    const result = await handleTicketTool('ticket_search', { statusIds: ['s1', 's3'] }, testClient());
    const text = result.content[0].text as string;
    expect(text).toContain('ID: tk-1');
    expect(text).not.toContain('ID: tk-2');
    expect(text).toContain('ID: tk-3');
  });

  /**
   * Models live IIQ POST /tickets (verified 2026-11-06): pages ONLY by the $p/$s query
   * (body Paging is ignored; default page size 20), filters by agent and keyword facets,
   * and ignores body SearchText.
   */
  function iiqTicketsHandler(dataset: ReturnType<typeof mkTicket>[], seen: Array<{ url: URL; body: any }> = []) {
    return http.post(`${BASE}/tickets`, async ({ request }) => {
      const url = new URL(request.url);
      const body = (await request.json()) as any;
      seen.push({ url, body });
      const filters: Array<{ Facet: string; Id?: string; Value?: string }> = body.Filters ?? [];
      const agentIds = filters.filter((f) => f.Facet === 'agent').map((f) => f.Id);
      const keywords = filters.filter((f) => f.Facet === 'keyword').map((f) => String(f.Value).toLowerCase());
      const matched = dataset.filter(
        (t) =>
          (agentIds.length === 0 || agentIds.includes(t.AssignedToId)) &&
          keywords.every((k) => `${t.TicketNumber} ${t.Subject}`.toLowerCase().includes(k)),
      );
      const p = Number(url.searchParams.get('$p') ?? 0);
      const s = Number(url.searchParams.get('$s') ?? 20);
      const items = matched.slice(p * s, p * s + s);
      return HttpResponse.json({
        Items: items,
        ItemCount: items.length,
        Paging: { PageIndex: p, PageSize: s, PageCount: Math.ceil(matched.length / s), TotalRows: matched.length },
      });
    });
  }

  it('returns the requested page and page size, paging via the $p/$s query (#94)', async () => {
    const dataset = Array.from({ length: 120 }, (_, i) => mkTicket(String(i), 's1', 'a'));
    const seen: Array<{ url: URL; body: any }> = [];
    server.use(iiqTicketsHandler(dataset, seen));

    const text = (await handleTicketTool('ticket_search', { pageIndex: 1, pageSize: 50 }, testClient())).content[0]
      .text as string;

    expect(text.match(/ID: tk-\d+/g)).toHaveLength(50);
    expect(text).toMatch(/ID: tk-50\b/);
    expect(text).toMatch(/ID: tk-99\b/);
    expect(text).not.toMatch(/ID: tk-49\b/);
    expect(text).toContain('Page 2 of 3');
    expect(seen[0].body).not.toHaveProperty('Paging');
  });

  it('reports the server total (Paging.TotalRows), not the page item count', async () => {
    const dataset = Array.from({ length: 120 }, (_, i) => mkTicket(String(i), 's1', 'a'));
    server.use(iiqTicketsHandler(dataset));

    const text = (await handleTicketTool('ticket_search', { pageSize: 5 }, testClient())).content[0].text as string;

    expect(text).toContain('Found 120 tickets (showing 5)');
  });

  it('shows each ticket status from WorkflowStep', async () => {
    server.use(iiqTicketsHandler([mkTicket('1', 's1', 'a')]));

    const text = (await handleTicketTool('ticket_search', {}, testClient())).content[0].text as string;

    expect(text).toContain('Status: Step s1 (Status s1)');
    expect(text).not.toContain('Status: Unknown');
  });

  it('scans status pages via the $p/$s query, finding matches beyond the first page (#94)', async () => {
    const dataset = Array.from({ length: 250 }, (_, i) => mkTicket(String(i), i === 230 ? 's1' : 's2', 'a'));
    const seen: Array<{ url: URL; body: any }> = [];
    server.use(iiqTicketsHandler(dataset, seen));

    const text = (await handleTicketTool('ticket_search', { statusIds: ['s1'] }, testClient())).content[0]
      .text as string;

    expect(text).toMatch(/ID: tk-230\b/);
    expect(seen.map((r) => r.url.searchParams.get('$p'))).toEqual(['0', '1', '2']);
    expect(seen.every((r) => r.url.searchParams.get('$s') === '100')).toBe(true);
  });

  it('sends searchText as a keyword facet, ANDed with the other facets (#92)', async () => {
    const dataset = [
      mkTicket('1', 's1', 'a1', 'Projector will not turn on'),
      mkTicket('2', 's1', 'a2', 'Projector bulb out'),
      mkTicket('3', 's1', 'a1', 'Chromebook screen cracked'),
    ];
    const seen: Array<{ url: URL; body: any }> = [];
    server.use(iiqTicketsHandler(dataset, seen));

    const text = (await handleTicketTool('ticket_search', { searchText: 'projector', agentIds: ['a1'] }, testClient()))
      .content[0].text as string;

    expect(text).toMatch(/ID: tk-1\b/);
    expect(text).not.toMatch(/ID: tk-2\b/);
    expect(text).not.toMatch(/ID: tk-3\b/);
    expect(seen[0].body.Filters).toEqual(
      expect.arrayContaining([
        { Facet: 'keyword', Value: 'projector' },
        { Facet: 'agent', Id: 'a1' },
      ]),
    );
    expect(seen[0].body).not.toHaveProperty('SearchText');
  });

  it('resolves an agent email (any domain) to a user GUID and filters by it', async () => {
    let capturedFilters: Array<{ Facet: string; Id: string }> | undefined;
    // Models live IIQ POST /users (#93): body SearchText is ignored (returns an unrelated first
    // page); only the `email` facet narrows to the user, matching case-insensitively.
    const unrelated = Array.from({ length: 20 }, (_, i) => ({ UserId: `u-${i}`, Email: `user${i}@example.org` }));
    server.use(
      http.post(`${BASE}/users`, async ({ request }) => {
        const body = (await request.json()) as { Filters?: Array<{ Facet: string; Value?: string }> };
        const emailFacet = (body.Filters ?? []).find((f) => f.Facet === 'email');
        const items = emailFacet
          ? [{ UserId: 'agent-42', Email: 'agent@example.org' }].filter(
              (u) => u.Email === emailFacet.Value?.toLowerCase(),
            )
          : unrelated;
        return HttpResponse.json({
          Items: items,
          ItemCount: items.length,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 20 },
        });
      }),
      http.post(`${BASE}/tickets`, async ({ request }) => {
        const body = (await request.json()) as { Filters?: Array<{ Facet: string; Id: string }> };
        capturedFilters = body.Filters;
        return HttpResponse.json({
          Items: [mkTicket('1', 's1', 'agent-42')],
          ItemCount: 1,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 20 },
        });
      }),
    );
    const result = await handleTicketTool('ticket_search', { agentEmails: ['Agent@Example.org'] }, testClient());
    const text = result.content[0].text as string;
    expect(text).toContain('ID: tk-1');
    expect(capturedFilters).toEqual([{ Facet: 'agent', Id: 'agent-42' }]);
  });

  it('rejects a malformed email and makes no ticket query', async () => {
    let postTicketsCalled = false;
    server.use(
      http.post(`${BASE}/tickets`, () => {
        postTicketsCalled = true;
        return HttpResponse.json({ Items: [], ItemCount: 0 });
      }),
    );
    const result = await handleTicketTool('ticket_search', { agentEmails: ['notanemail'] }, testClient());
    expect(result.content[0].text as string).toContain('Invalid email');
    expect(result.isError).toBe(true);
    expect(postTicketsCalled).toBe(false);
  });

  it('returns "no user found" for a well-formed email matching no user, and makes no ticket query', async () => {
    let postTicketsCalled = false;
    server.use(
      http.post(`${BASE}/users`, () =>
        HttpResponse.json({ Items: [], ItemCount: 0, Paging: { PageIndex: 0, PageCount: 1, PageSize: 100 } }),
      ),
      http.post(`${BASE}/tickets`, () => {
        postTicketsCalled = true;
        return HttpResponse.json({ Items: [], ItemCount: 0 });
      }),
    );
    const result = await handleTicketTool('ticket_search', { agentEmails: ['ghost@example.org'] }, testClient());
    expect(result.content[0].text as string).toContain('No user found for');
    expect(result.isError).toBe(true);
    expect(postTicketsCalled).toBe(false);
  });

  it('bounds the status scan, reports truncation, and never fetches per-ticket details', async () => {
    let postCount = 0;
    let getTicketCalled = false;
    server.use(
      http.post(`${BASE}/tickets`, () => {
        postCount += 1;
        return HttpResponse.json({
          Items: [mkTicket('1', 's1', 'a')],
          ItemCount: 1,
          Paging: { PageIndex: 0, PageCount: 10, PageSize: 100 },
        });
      }),
      http.get(`${BASE}/tickets/:ticketId`, () => {
        getTicketCalled = true;
        return HttpResponse.json({ Success: true, Data: {} });
      }),
    );
    const result = await handleTicketTool('ticket_search', { statusIds: ['s1'] }, testClient());
    const text = result.content[0].text as string;
    expect(text).toContain('Note: results may be incomplete');
    expect(text).toContain('scanned 5 of 10 pages');
    expect(postCount).toBeLessThanOrEqual(5);
    expect(getTicketCalled).toBe(false);
  });

  // Codex review: validation accepts an uppercase GUID, so the status filter compares case-insensitively.
  it('matches an uppercase status ID against the lowercase ID IIQ returns', async () => {
    const status = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    server.use(
      http.post(`${BASE}/tickets`, () =>
        HttpResponse.json({
          Items: [mkTicket('1', status, 'a'), mkTicket('2', 'other', 'a')],
          ItemCount: 2,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 100, TotalRows: 2 },
        }),
      ),
    );
    const text = (await handleTicketTool('ticket_search', { statusIds: [status.toUpperCase()] }, testClient()))
      .content[0].text as string;
    expect(text).toMatch(/^Found 1 tickets \(showing 1\)/);
    expect(text).toContain('#1001');
  });

  // Codex review: fractional paging rounds down once (issue #98), so both branches name the same page.
  it.each([[{}], [{ statusIds: ['s1'] }]])('rounds fractional paging the same way with %j', async (filter) => {
    const params: string[] = [];
    const items = Array.from({ length: 6 }, (_, i) => mkTicket(String(i), 's1', 'a'));
    server.use(
      http.post(`${BASE}/tickets`, ({ request }) => {
        params.push(new URL(request.url).search);
        return HttpResponse.json({
          Items: items,
          ItemCount: 6,
          Paging: { PageIndex: 0, PageCount: 1, PageSize: 100, TotalRows: 6 },
        });
      }),
    );
    const text = (await handleTicketTool('ticket_search', { ...filter, pageIndex: 1.9, pageSize: 2.8 }, testClient()))
      .content[0].text as string;
    expect(text).toMatch(/\nPage 2 of \d+$/);
    if ('statusIds' in filter) expect(text).toMatch(/\(showing 2\)/);
    else expect(params[0]).toBe('?$p=1&$s=2');
  });

  it('surfaces a page-fetch failure as an error (never partial-as-complete)', async () => {
    server.use(http.post(`${BASE}/tickets`, () => new HttpResponse(null, { status: 500 })));
    const result = await handleTicketTool('ticket_search', { statusIds: ['s1'] }, testClient());
    expect(result.content[0].text as string).toContain('Error');
  });

  it('reports truncation (not a definitive empty) when the capped scan finds no match but more pages exist', async () => {
    // Every scanned page has a non-matching status, but PageCount (10) exceeds maxPages (5).
    server.use(
      http.post(`${BASE}/tickets`, () =>
        HttpResponse.json({
          Items: [mkTicket('1', 's2', 'a')],
          ItemCount: 1,
          Paging: { PageIndex: 0, PageCount: 10, PageSize: 100 },
        }),
      ),
    );
    const result = await handleTicketTool('ticket_search', { statusIds: ['s1'] }, testClient());
    const text = result.content[0].text as string;
    expect(text).toContain('Note: results may be incomplete');
    expect(text).toContain('scanned 5 of 10 pages');
    expect(text).not.toBe('No tickets found matching your search criteria.');
  });
});
// #118 D8: IIQ answers { Item: { TicketId } } for a ticket with no SLA; that used to print "Status: Active".
describe('ticket_get_sla', () => {
  const TICKET = '77777777-7777-4777-8777-777777777777';
  const SLA_URL = `https://test.incidentiq.com/api/v1.0/tickets/${TICKET}/sla`;
  const run = async () =>
    (await handleTicketTool('ticket_get_sla', { ticketId: TICKET }, testClient())).content[0].text;

  it('reports no SLA for the TicketId-only record', async () => {
    server.use(http.get(SLA_URL, () => HttpResponse.json({ Item: { TicketId: TICKET } })));
    expect(await run()).toBe(`No SLA assigned to ticket ${TICKET}.`);
  });

  it('lists the assigned SLA fields', async () => {
    server.use(
      http.get(SLA_URL, () => HttpResponse.json({ Item: { TicketId: TICKET, SlaName: 'Standard', IsBreached: true } })),
    );
    expect(await run()).toBe(`SLA for ticket ${TICKET}:\nIsBreached: true\nSlaName: Standard`);
  });
});
