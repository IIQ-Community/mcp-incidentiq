/**
 * TEAMS TOOLS
 *
 * IT support teams for K-12 districts: list, search, read a team and its members.
 */

import type { IncidentIQClient } from '../api/client.js';
import { displayDay, isPresent, lines, segments, shown } from '../api/format.js';
import {
  formatListPage,
  iiqListAll,
  iiqServerTotal,
  matchesText,
  normalizePageIndex,
  normalizePageSize,
} from '../api/paging.js';
import { pathSegment } from '../api/path.js';
import type { PaginatedResponse } from '../types/common.js';
import { errorResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

/** Team as returned by GET /teams/all and /teams/{id} (live shape, probed 2026-11-27). */
interface Team {
  TeamId?: string;
  TeamName?: string;
  MembersCount?: number;
  Description?: string;
  CreatedByName?: string;
  IsAssignable?: boolean;
  CreatedDate?: string;
}

/** Member as returned by GET /teams/{id}/members (a user record). */
interface TeamMember {
  UserId?: string;
  Name?: string;
  Email?: string;
  LocationName?: string;
  Role?: { Name?: string };
}

export const teamTools: ToolDefinition[] = [
  // List and Search Operations
  {
    name: 'team_get_all',
    description: 'Get all IT support teams in the district',
    inputSchema: {
      type: 'object',
      properties: {
        pageSize: {
          type: 'number',
          description: 'Number of results per page (default: 100)',
        },
        pageIndex: {
          type: 'number',
          description: 'Page index for pagination (0-based)',
        },
        sortDirection: {
          type: 'string',
          enum: ['Ascending', 'Descending'],
          description: 'Sort direction (default: Descending)',
        },
      },
    },
  },
  {
    name: 'team_search',
    description: 'Search for teams by name or description',
    inputSchema: {
      type: 'object',
      properties: {
        searchText: {
          type: 'string',
          description: 'Text to search for in team names and descriptions',
        },
        pageSize: {
          type: 'number',
          description: 'Number of results per page (default: 20)',
        },
        pageIndex: {
          type: 'number',
          description: 'Page index for pagination (0-based)',
        },
      },
    },
  },

  // Individual Team Operations
  {
    name: 'team_get',
    description: 'Get detailed information about a specific team',
    inputSchema: {
      type: 'object',
      properties: {
        teamId: {
          type: 'string',
          description: 'The GUID of the team',
        },
      },
      required: ['teamId'],
    },
  },
  {
    name: 'team_get_members',
    description: 'Get all members of a specific team',
    inputSchema: {
      type: 'object',
      properties: {
        teamId: {
          type: 'string',
          description: 'The GUID of the team',
        },
      },
      required: ['teamId'],
    },
  },
];

const nameOf = (value: unknown): string => shown(value) ?? '(unnamed)';
const idLine = (id: unknown, indent = ''): string | undefined =>
  isPresent(id) ? `${indent}ID: ${String(id)}` : undefined;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const members = (n: number) => `${n} member${n === 1 ? '' : 's'}`;

function teamRow(team: Team): string {
  const count = isCount(team.MembersCount) ? ` — ${members(team.MembersCount)}` : '';
  return lines([
    `• ${nameOf(team.TeamName)}${count}`,
    shown(team.Description) && `  Description: ${shown(team.Description)}`,
    idLine(team.TeamId, '  '),
  ]);
}

function teamDetail(team: Team): string {
  const day = displayDay(team.CreatedDate);
  const by = shown(team.CreatedByName);
  return lines([
    `Team: ${nameOf(team.TeamName)}`,
    segments([
      isCount(team.MembersCount) ? `Members: ${team.MembersCount}` : undefined,
      typeof team.IsAssignable === 'boolean' ? `Assignable: ${team.IsAssignable ? 'Yes' : 'No'}` : undefined,
    ]),
    day && `Created: ${day}${by ? ` by ${by}` : ''}`,
    shown(team.Description) && `Description: ${shown(team.Description)}`,
    idLine(team.TeamId),
  ]);
}

function memberRow(member: TeamMember): string {
  const role = shown(member.Role?.Name);
  const contact = segments([
    shown(member.Email) && `Email: ${shown(member.Email)}`,
    shown(member.LocationName) && `Location: ${shown(member.LocationName)}`,
  ]);
  return lines([
    `• ${nameOf(member.Name)}${role ? ` — ${role}` : ''}`,
    contact && `  ${contact}`,
    idLine(member.UserId, '  '),
  ]);
}

async function teamResult(toolName: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  switch (toolName) {
    case 'team_get_all': {
      const pageIndex = normalizePageIndex(args.pageIndex);
      const pageSize = normalizePageSize(args.pageSize || 100);
      const $d = args.sortDirection || 'Descending';
      const readPage = (i: number) =>
        client.request<PaginatedResponse<Team>>({
          method: 'GET',
          url: '/teams/all',
          params: { $p: i, $s: pageSize, $d },
        });
      const response = await readPage(pageIndex);
      return formatListPage({
        rows: response?.Items ?? [],
        total: await iiqServerTotal(response, pageIndex, readPage),
        pageIndex,
        pageSize,
        noun: 'teams',
        emptyText: 'No teams found.',
        render: teamRow,
      });
    }

    case 'team_search': {
      // IIQ has no team search (POST /teams returns 405), so filter the full team list.
      const { items, truncated } = await iiqListAll<Team>(client, '/teams/all');
      const matched = items.filter((team) => matchesText(args.searchText, team.TeamName, team.Description));
      return formatListPage({
        rows: matched,
        pageIndex: normalizePageIndex(args.pageIndex),
        pageSize: normalizePageSize(args.pageSize || 20),
        noun: 'teams',
        emptyText: 'No teams match your search.',
        render: teamRow,
        truncated,
      });
    }

    case 'team_get': {
      const response = await client.request<{ Item?: Team | null }>({
        method: 'GET',
        url: `/teams/${pathSegment(args.teamId)}`,
      });
      return textResult(response?.Item ? teamDetail(response.Item) : `Team ${args.teamId} not found.`);
    }

    case 'team_get_members': {
      const response = await client.request<PaginatedResponse<TeamMember>>({
        method: 'GET',
        url: `/teams/${pathSegment(args.teamId)}/members`,
      });
      const rows = response?.Items ?? [];
      if (!rows.length) return textResult('No members found for this team.');
      return textResult(`Team members (${rows.length}):\n\n${rows.map(memberRow).join('\n\n')}`);
    }

    default:
      throw new Error(`Unknown team tool: ${toolName}`);
  }
}

export async function handleTeamTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return await teamResult(name, args ?? {}, client);
  } catch (error: any) {
    return errorResult(`Error: ${error.message}`);
  }
}
