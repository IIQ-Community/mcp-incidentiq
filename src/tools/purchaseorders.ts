/**
 * PURCHASE ORDERS TOOLS
 * 
 * Purchase order management for K-12 districts
 * List, search and read purchase orders (IIQ has no PO line-item, history or status routes)
 */

import type { IncidentIQClient } from '../api/client.js';
import { iiqListAll, iiqPage, matchesText } from '../api/paging.js';
import { pathSegment } from '../api/path.js';
import { jsonResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

/** Purchase order as returned by GET /purchaseorders (live shape, verified 2026-11-06). */
interface ListedPurchaseOrder {
  PoNumber?: string;
  Notes?: string;
  IsApproved?: boolean;
  IsClosed?: boolean;
  CreatedDate?: string;
}

/** Maps the tool's status vocabulary onto the live IsApproved/IsClosed flags. */
function hasStatus(po: ListedPurchaseOrder, status: string): boolean {
  switch (status) {
    case 'pending': return !po.IsApproved && !po.IsClosed;
    case 'approved': return !!po.IsApproved && !po.IsClosed;
    case 'completed': return !!po.IsClosed;
    default: return true;
  }
}

/**
 * Calendar day (YYYY-MM-DD) of a date or timestamp. Comparing days makes both range bounds
 * inclusive whole days with no timezone implied: IIQ CreatedDate carries no offset, and
 * date-only inputs would otherwise parse as UTC.
 */
export function day(value: string | undefined): string | undefined {
  return value ? String(value).slice(0, 10) : undefined;
}

export const purchaseOrderTools: ToolDefinition[] = [
  // List and Search Operations
  {
    name: 'purchaseorder_get_all',
    description: 'Get all purchase orders (paged)',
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
    name: 'purchaseorder_search',
    description: 'Search for purchase orders by various criteria',
    inputSchema: {
      type: 'object',
      properties: {
        searchText: {
          type: 'string',
          description: 'Text to search for in PO numbers and notes',
        },
        status: {
          type: 'string',
          enum: ['pending', 'approved', 'completed'],
          description: 'Filter by status (pending = not approved, approved = approved and open, completed = closed)',
        },
        dateFrom: {
          type: 'string',
          description: 'Start date for PO creation (ISO format)',
        },
        dateTo: {
          type: 'string',
          description: 'End date for PO creation (ISO format)',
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

  // Individual PO Operations
  {
    name: 'purchaseorder_get',
    description: 'Get detailed information about a specific purchase order',
    inputSchema: {
      type: 'object',
      properties: {
        purchaseOrderId: {
          type: 'string',
          description: 'The GUID of the purchase order',
        },
      },
      required: ['purchaseOrderId'],
    },
  },
];

/** Raw IIQ data for a purchase order tool; `handlePurchaseOrderTool` encodes it as the MCP result. */
async function purchaseOrderData(toolName: string, args: any, client: IncidentIQClient): Promise<unknown> {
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
    case 'purchaseorder_get_all': {
      const params = {
        $p: args.pageIndex || 0,
        $s: args.pageSize || 100,
        $d: args.sortDirection || 'Descending',
      };
      return await makeRequest('GET', '/purchaseorders', { params });
    }

    case 'purchaseorder_search': {
      // IIQ has no PO search (POST /purchaseorders returns 405), so filter the full PO list.
      const { items, truncated } = await iiqListAll<ListedPurchaseOrder>(client, '/purchaseorders');
      const from = day(args.dateFrom);
      const to = day(args.dateTo);
      const matched = items.filter((po) => {
        const created = day(po.CreatedDate);
        return matchesText(args.searchText, po.PoNumber, po.Notes) &&
          (!args.status || hasStatus(po, args.status)) &&
          (from === undefined || (created !== undefined && created >= from)) &&
          (to === undefined || (created !== undefined && created <= to));
      });
      return iiqPage(matched, args.pageIndex || 0, args.pageSize || 20, truncated);
    }

    case 'purchaseorder_get': {
      return await makeRequest('GET', `/purchaseorders/${pathSegment(args.purchaseOrderId)}`);
    }

    default:
      throw new Error(`Unknown purchase order tool: ${toolName}`);
  }
}

export async function handlePurchaseOrderTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return jsonResult(await purchaseOrderData(name, args, client));
  } catch (error: any) {
    return textResult(`Error: ${error.message}`);
  }
}
