/**
 * TEAMS TOOLS
 * 
 * IT support team management for K-12 districts
 * Manage support teams, assignments, and member management
 */

import type { IncidentIQClient } from '../api/client.js';
import { iiqListAll, iiqPage, matchesText } from '../api/paging.js';
import { pathSegment } from '../api/path.js';
import { jsonResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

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

/** Raw IIQ data for a team tool; `handleTeamTool` encodes it as the MCP result. */
async function teamData(toolName: string, args: any, client: IncidentIQClient): Promise<unknown> {
  // Helper function to make requests
  const makeRequest = async (method: string, url: string, options: any = {}) => {
    const config: any = {
      method,
      url,
      ...options,
    };
    return await client.request(config);
  };

  switch (toolName) {
    case 'team_get_all': {
      const params = {
        $p: args.pageIndex || 0,
        $s: args.pageSize || 100,
        $d: args.sortDirection || 'Descending',
      };
      return await makeRequest('GET', '/teams/all', { params });
    }

    case 'team_search': {
      // IIQ has no team search (POST /teams returns 405), so filter the full team list.
      const { items, truncated } = await iiqListAll<{ TeamName?: string; Description?: string }>(client, '/teams/all');
      const matched = items.filter((team) => matchesText(args.searchText, team.TeamName, team.Description));
      return iiqPage(matched, args.pageIndex || 0, args.pageSize || 20, truncated);
    }

    case 'team_get': {
      return await makeRequest('GET', `/teams/${pathSegment(args.teamId)}`);
    }

    case 'team_get_members': {
      return await makeRequest('GET', `/teams/${pathSegment(args.teamId)}/members`);
    }

    default:
      throw new Error(`Unknown team tool: ${toolName}`);
  }
}

export async function handleTeamTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return jsonResult(await teamData(name, args, client));
  } catch (error: any) {
    return textResult(`Error: ${error.message}`);
  }
}
