import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { handleUserTool, userTools } from '../../../src/tools/users';
import { server } from '../../mocks/server';
import { testClient } from '../../helpers/client';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('User Tools', () => {
  describe('Tool Definitions', () => {
    it('should define all expected user tools', () => {
      const toolNames = userTools.map((t) => t.name);

      expect(toolNames).toContain('user_search_advanced');
      expect(toolNames).toContain('user_get_details');
      expect(toolNames).toContain('user_get_all_agents');
    });

    it('should have proper input schemas', () => {
      const searchTool = userTools.find((t) => t.name === 'user_search_advanced');

      expect(searchTool?.inputSchema.properties).toHaveProperty('searchText');
      expect(searchTool?.inputSchema.properties).toHaveProperty('userType');
      expect(searchTool?.inputSchema.properties).toHaveProperty('grade');
      expect(searchTool?.inputSchema.properties).toHaveProperty('pageSize');
    });
  });

  describe('handleUserTool', () => {
    describe('user_search_advanced', () => {
      it('should search users with text filter', async () => {
        const result = await handleUserTool(
          'user_search_advanced',
          {
            searchText: 'jane',
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
        expect(result.content[0].text).toContain('Found');
        expect(result.content[0].text).toContain('Jane Staff');
        expect(result.content[0].text).toContain('jane.staff@example.test');
      });

      it('should handle empty search results', async () => {
        const result = await handleUserTool(
          'user_search_advanced',
          {
            searchText: 'nonexistent',
          },
          testClient(),
        );

        expect(result.content[0].text).toContain('No users found');
      });

      it('should apply user type filter', async () => {
        const result = await handleUserTool(
          'user_search_advanced',
          {
            userType: 'Staff',
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
        expect(result.content[0].text).toContain('Found');
      });

      it('should handle pagination parameters', async () => {
        const result = await handleUserTool(
          'user_search_advanced',
          {
            searchText: 'user',
            pageSize: 5,
            pageIndex: 0,
          },
          testClient(),
        );

        expect(result.content[0].type).toBe('text');
      });
    });

    describe('user_get_details', () => {
      const USER_ID = '0b3c9a2e-1f4d-4a6b-9c8e-7d5f3a1b2c4d';
      const answer = (body: JsonBodyType) =>
        server.use(http.get(`https://test.incidentiq.com/api/v1.0/users/${USER_ID}`, () => HttpResponse.json(body)));

      it('renders the user in a GET /users/{id} Item', async () => {
        answer({
          Item: {
            UserId: USER_ID,
            FirstName: 'Ada',
            LastName: 'Teacher',
            Email: 'ada@example.test',
            LocationName: 'Golden School',
            IsActive: true,
          },
        });
        const text = (await handleUserTool('user_get_details', { userId: USER_ID }, testClient())).content[0]
          .text as string;
        expect(text).toMatch(/^User Details:\nName: Ada Teacher/);
        expect(text).toContain('Email: ada@example.test');
        expect(text).toContain('Location: Golden School');
        expect(text).toContain('Status: Active');
      });

      // Codex review: an envelope with no user record is not a user (was "Name: undefined undefined").
      it.each([[{}], [{ Item: null }], [{ Success: false, Data: null }]])(
        'answers "User not found." for %j',
        async (body) => {
          answer(body);
          const result = await handleUserTool('user_get_details', { userId: USER_ID }, testClient());
          expect(result.content[0].text).toBe('User not found.');
          expect(result.isError).toBeUndefined();
        },
      );

      it.each([[{}], [{ Item: null }]])('user_get_current flags %j as a failure', async (body) => {
        answer(body);
        const client = testClient();
        vi.spyOn(client, 'keyOwnerId').mockReturnValue(USER_ID);
        const result = await handleUserTool('user_get_current', {}, client);
        expect(result.content[0].text).toBe('Unable to retrieve current user information.');
        expect(result.isError).toBe(true);
      });

      // Codex review: only a direct 404 on the key owner's own record says the user is missing.
      it.each([
        ['a direct 404 as a clean miss', false, undefined],
        ['a 404 after a redirect as a failure', true, true],
      ])('user_get_current reports %s', async (_label, redirect, isError) => {
        const BASE = 'https://test.incidentiq.com/api/v1.0';
        server.use(
          http.get(`${BASE}/users/${USER_ID}`, () =>
            redirect
              ? new HttpResponse(null, { status: 302, headers: { Location: `${BASE}/elsewhere` } })
              : HttpResponse.json({ Message: 'nope' }, { status: 404 }),
          ),
          http.get(`${BASE}/elsewhere`, () => HttpResponse.json({ Message: 'nope' }, { status: 404 })),
        );
        const client = testClient();
        vi.spyOn(client, 'keyOwnerId').mockReturnValue(USER_ID);
        const result = await handleUserTool('user_get_current', {}, client);
        expect(result.content[0].text).toBe("The API key's user was not found in IncidentIQ.");
        expect(result.isError).toBe(isError);
      });
    });

    describe('user_get_all_agents', () => {
      it('should retrieve all IT agents', async () => {
        const result = await handleUserTool('user_get_all_agents', {}, testClient());

        expect(result.content[0].text).toContain('IT support agents');
        expect(result.content[0].text).toContain('Sally Technician');
        expect(result.content[0].text).toContain('sally.technician@example.test');
      });

      it('should show agent details properly formatted', async () => {
        const result = await handleUserTool('user_get_all_agents', {}, testClient());

        expect(result.content[0].text).toContain('IT support agents');
        expect(result.content[0].text).toContain('Email:');
      });
    });

    describe('Error Handling', () => {
      it('should handle unknown tool gracefully', async () => {
        const result = await handleUserTool('invalid_tool', {}, testClient());

        expect(result.content[0].text).toContain('Error');
        expect(result.content[0].text).toContain('Unknown');
      });

      it('should handle API errors gracefully', async () => {
        // Test with valid tool name but potentially failing API call
        const result = await handleUserTool(
          'user_search_advanced',
          {
            searchText: 'test',
          },
          testClient(),
        );

        // Should still return a result even if API fails
        expect(result.content).toBeDefined();
        expect(result.content[0].type).toBe('text');
      });
    });
  });
});
describe('IIQ paging via the $p/$s query (#94)', () => {
  // Models live IIQ POST /users (verified 2026-11-06): body Paging is ignored and the
  // default page is index 0 with 20 rows; only the $p/$s query pages.
  const users = Array.from({ length: 250 }, (_, i) => ({ UserId: `u-${i}`, Name: `User ${i}`, IsActive: true }));
  beforeEach(() => {
    server.use(
      http.post('https://test.incidentiq.com/api/v1.0/users', ({ request }) => {
        const url = new URL(request.url);
        const p = Number(url.searchParams.get('$p') ?? 0);
        const s = Number(url.searchParams.get('$s') ?? 20);
        const items = users.slice(p * s, p * s + s);
        return HttpResponse.json({
          Items: items,
          ItemCount: items.length,
          Paging: { PageIndex: p, PageSize: s, PageCount: Math.ceil(users.length / s), TotalRows: users.length },
        });
      }),
    );
  });

  it('user_search_advanced returns the requested page', async () => {
    const text = (await handleUserTool('user_search_advanced', { pageIndex: 1, pageSize: 50 }, testClient())).content[0]
      .text as string;
    expect(text).toMatch(/• User 50\n/);
    expect(text).not.toMatch(/• User 0\n/);
  });

  it('user_search_advanced reports the server total (Paging.TotalRows) and page count', async () => {
    const text = (await handleUserTool('user_search_advanced', { pageIndex: 1, pageSize: 50 }, testClient())).content[0]
      .text as string;
    expect(text).toContain('Found 250 users');
    expect(text).toContain('Page 2 of 5');
  });

  it('user_get_students returns the requested page size and the server total', async () => {
    const text = (await handleUserTool('user_get_students', { pageSize: 100 }, testClient())).content[0].text as string;
    expect(text).toContain('Found 250 students (showing 100):');
  });

  it('user_get_staff returns a 25-row page by default and the server total', async () => {
    const text = (await handleUserTool('user_get_staff', {}, testClient())).content[0].text as string;
    expect(text).toContain('Found 250 staff members (showing 25):');
  });
});

describe('user_search_advanced text search', () => {
  // Live IIQ ignores body SearchText on POST /users; GET /users/search/{term} is the text
  // search (matches last name, email or username), paged by $p/$s. Verified 2026-11-06.
  it('searches via GET /users/search/{term}, not an ignored body SearchText', async () => {
    const seen: URL[] = [];
    server.use(
      http.post('https://test.incidentiq.com/api/v1.0/users', () =>
        HttpResponse.json({
          Items: [{ UserId: 'wrong', Name: 'Unfiltered Person' }],
          ItemCount: 1,
          Paging: { TotalRows: 20000 },
        }),
      ),
      http.get('https://test.incidentiq.com/api/v1.0/users/search/:term', ({ request, params }) => {
        seen.push(new URL(request.url));
        const items = params.term === 'Rivera' ? [{ UserId: 'u-1', Name: 'Sam Rivera', IsActive: true }] : [];
        return HttpResponse.json({
          Items: items,
          ItemCount: items.length,
          Paging: { PageIndex: 0, PageSize: 25, PageCount: 1, TotalRows: items.length },
        });
      }),
    );

    const text = (await handleUserTool('user_search_advanced', { searchText: 'Rivera', pageSize: 25 }, testClient()))
      .content[0].text as string;

    expect(text).toContain('Sam Rivera');
    expect(text).not.toContain('Unfiltered Person');
    expect(text).toContain('Found 1 users');
    expect(seen[0].searchParams.get('$s')).toBe('25');
  });
});

describe('user_quick_search query values', () => {
  it('sends q and limit as encoded query params, so a value cannot add a parameter', async () => {
    const urls: URL[] = [];
    server.use(
      http.get('https://test.incidentiq.com/api/v1.0/users/quick', ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ Items: [] });
      }),
    );
    await handleUserTool('user_quick_search', { query: 'a&b', limit: '5&admin=1' }, testClient());
    expect(urls).toHaveLength(1);
    expect(urls[0].searchParams.get('q')).toBe('a&b');
    expect(urls[0].searchParams.get('limit')).toBe('5&admin=1');
    expect(urls[0].searchParams.has('admin')).toBe(false);
  });
});
