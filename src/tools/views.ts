/**
 * View Management Tools for IncidentIQ
 * Customizable data views and dashboards
 */

import type { IncidentIQClient } from '../api/client.js';
import { isPresent, lines, shown } from '../api/format.js';
import { errorResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

/** MCP tool definitions for customizable data views. */
export const viewTools: ToolDefinition[] = [
  {
    name: 'view_list_all',
    description: 'Get list of all available views in the system',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'view_list_user',
    description: 'Get views available to the current user',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'view_list_tickets',
    description: 'Get all ticket-specific views',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'view_list_assets',
    description: 'Get all asset-specific views',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'view_list_users',
    description: 'Get all user directory views',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

/** View as returned by the /views routes (live shape, probed 2026-11-27): no Description, IsPublic or IsDefault. */
interface IIQView {
  ViewId?: string;
  Name?: string;
  ViewTypeId?: number;
  PageSize?: number;
  Sort?: { Field?: string; Direction?: string };
  Filters?: unknown[];
  Columns?: unknown[];
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function viewRow(view: IIQView): string {
  const parts = [
    Array.isArray(view.Columns) ? plural(view.Columns.length, 'column') : undefined,
    Array.isArray(view.Filters) ? plural(view.Filters.length, 'filter') : undefined,
    typeof view.PageSize === 'number' && Number.isFinite(view.PageSize) ? `${view.PageSize} rows/page` : undefined,
  ].filter((part): part is string => part !== undefined);
  const sortField = shown(view.Sort?.Field);
  const direction = shown(view.Sort?.Direction);
  return lines([
    `• ${shown(view.Name) ?? '(unnamed)'}${parts.length ? ` — ${parts.join(', ')}` : ''}`,
    sortField && `  Sort: ${sortField}${direction ? ` ${direction}` : ''}`,
    isPresent(view.ViewId) ? `  ID: ${view.ViewId}` : undefined,
  ]);
}

/** Title, empty text and client call for each view tool. Only views IIQ returns are listed. */
const VIEW_LISTS: Record<
  string,
  { title: string; emptyText: string; read: (client: IncidentIQClient) => Promise<IIQView[]> }
> = {
  view_list_all: { title: 'Views', emptyText: 'No views configured.', read: (client) => client.getViews() },
  view_list_user: {
    title: 'Your views',
    emptyText: 'No views saved for you.',
    read: (client) => client.getUserViews(),
  },
  view_list_tickets: {
    title: 'Ticket views',
    emptyText: 'No ticket views configured.',
    read: (client) => client.getTicketViews(),
  },
  view_list_assets: {
    title: 'Asset views',
    emptyText: 'No asset views configured.',
    read: (client) => client.getAssetViews(),
  },
  view_list_users: {
    title: 'User views',
    emptyText: 'No user views configured.',
    read: (client) => client.getUserSpecificViews(),
  },
};

export async function handleViewTool(name: string, _args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    const list = VIEW_LISTS[name];
    if (!list) throw new Error(`Unknown tool: ${name}`);
    const views = await list.read(client);
    return textResult(
      views.length ? `${list.title} (${views.length}):\n\n${views.map(viewRow).join('\n\n')}` : list.emptyText,
    );
  } catch (error: any) {
    return errorResult(`Error: ${error.message}`);
  }
}
