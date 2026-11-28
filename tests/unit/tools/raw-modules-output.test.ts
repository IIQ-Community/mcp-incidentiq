/**
 * Exact text for the modules that printed raw JSON before #118 (teams, purchase orders, SLAs, views,
 * notifications). Fixtures use live IIQ field names (probed 2026-11-27) and include missing, falsy,
 * blank and malformed values, so the Rendering rules in the Spec B plan are pinned exactly.
 */
import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { handleTeamTool } from '../../../src/tools/teams';
import { testClient } from '../../helpers/client';

const BASE = 'https://test.incidentiq.com/api/v1.0';
const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const U1 = '33333333-3333-4333-8333-333333333333';
const U2 = '44444444-4444-4444-8444-444444444444';

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const text = (result: { content: Array<{ text: string }> }) => result.content[0].text;
const page = (rows: object[], total = rows.length) => ({ Items: rows, ItemCount: rows.length, Paging: { TotalRows: total } });

const FULL_TEAM = {
  TeamId: T1, TeamName: 'Device Repair', MembersCount: 6, Description: 'Chromebook depot',
  CreatedByName: 'Pat Admin', IsAssignable: true, CreatedDate: '2024-08-01T09:15:00',
};
// No Description/CreatedByName, a blank-string description stand-in, one member, falsy flag, bad date.
const SPARSE_TEAM = { TeamId: T2, TeamName: 'Help Desk', MembersCount: 1, Description: '  ', IsAssignable: false, CreatedDate: '0' };

describe('team tools', () => {
  it('team_get_all prints a count header, rows and the page footer', async () => {
    const requests: string[] = [];
    server.use(http.get(`${BASE}/teams/all`, ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json(page([FULL_TEAM, SPARSE_TEAM]));
    }));
    expect(text(await handleTeamTool('team_get_all', {}, testClient()))).toBe(
      'Found 2 teams (showing 2):\n\n' +
      `• Device Repair — 6 members\n  Description: Chromebook depot\n  ID: ${T1}\n\n` +
      `• Help Desk — 1 member\n  ID: ${T2}\n\n` +
      'Page 1 of 1'
    );
    expect(requests).toEqual(['?$p=0&$s=100&$d=Descending']);
  });

  it('team_get_all omits a missing count and name, and says when there are no teams', async () => {
    server.use(http.get(`${BASE}/teams/all`, () => HttpResponse.json(page([{ TeamId: T1 }]))));
    expect(text(await handleTeamTool('team_get_all', undefined, testClient()))).toBe(
      `Found 1 teams (showing 1):\n\n• (unnamed)\n  ID: ${T1}\n\nPage 1 of 1`
    );
    server.use(http.get(`${BASE}/teams/all`, () => HttpResponse.json(page([]))));
    expect(text(await handleTeamTool('team_get_all', {}, testClient()))).toBe('No teams found.');
  });

  it('team_get_all pages on the server and reports a page past the end', async () => {
    server.use(http.get(`${BASE}/teams/all`, ({ request }) => {
      const p = Number(new URL(request.url).searchParams.get('$p'));
      return HttpResponse.json(p === 0 ? page([FULL_TEAM], 3) : page([], 0));
    }));
    expect(text(await handleTeamTool('team_get_all', { pageIndex: 5, pageSize: 1 }, testClient()))).toBe(
      'Page 6 is past the end: 3 teams match (3 pages).'
    );
  });

  it('team_get prints one line per present field', async () => {
    server.use(http.get(`${BASE}/teams/${T1}`, () => HttpResponse.json({ Item: FULL_TEAM })));
    expect(text(await handleTeamTool('team_get', { teamId: T1 }, testClient()))).toBe(
      'Team: Device Repair\nMembers: 6 | Assignable: Yes\nCreated: 2024-08-01 by Pat Admin\n' +
      `Description: Chromebook depot\nID: ${T1}`
    );
  });

  it('team_get keeps falsy values and omits blank, missing and unparseable ones', async () => {
    server.use(http.get(`${BASE}/teams/${T2}`, () => HttpResponse.json({ Item: SPARSE_TEAM })));
    expect(text(await handleTeamTool('team_get', { teamId: T2 }, testClient()))).toBe(
      `Team: Help Desk\nMembers: 1 | Assignable: No\nID: ${T2}`
    );
  });

  it('team_get says when IIQ returns no team', async () => {
    server.use(http.get(`${BASE}/teams/${T1}`, () => HttpResponse.json({ Item: null })));
    expect(text(await handleTeamTool('team_get', { teamId: T1 }, testClient()))).toBe(`Team ${T1} not found.`);
  });

  it('team_get_members lists name, role, email, location and ID only', async () => {
    server.use(http.get(`${BASE}/teams/${T1}/members`, () => HttpResponse.json(page([
      { UserId: U1, Name: 'Ada Tech', Username: 'atech', Phone: '555-0100', Email: 'ada@example.org',
        LocationName: 'District Office', Role: { Name: 'Agent' }, IsActive: true },
      { UserId: U2, Name: 'Bo Helper', Email: '', Role: {} },
    ]))));
    expect(text(await handleTeamTool('team_get_members', { teamId: T1 }, testClient()))).toBe(
      'Team members (2):\n\n' +
      `• Ada Tech — Agent\n  Email: ada@example.org | Location: District Office\n  ID: ${U1}\n\n` +
      `• Bo Helper\n  ID: ${U2}`
    );
  });

  it('team_get_members says when the team has no members', async () => {
    server.use(http.get(`${BASE}/teams/${T1}/members`, () => HttpResponse.json(page([]))));
    expect(text(await handleTeamTool('team_get_members', { teamId: T1 }, testClient()))).toBe('No members found for this team.');
  });
});
