/**
 * PURCHASE ORDERS TOOLS
 *
 * Purchase order management for K-12 districts
 * List, search and read purchase orders (IIQ has no PO line-item, history or status routes)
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

/** Purchase order as returned by GET /purchaseorders and /purchaseorders/{id} (live shape, probed 2026-11-27). */
interface ListedPurchaseOrder {
  PurchaseOrderId?: string;
  PoNumber?: string;
  Notes?: string;
  IsApproved?: boolean;
  IsClosed?: boolean;
  Budget?: number;
  BudgetUsed?: number;
  BudgetRemaining?: number;
  /** A count, not a list. */
  Purchases?: number;
  PurchaseTotalCosts?: number;
  CreatedByUser?: { Name?: string };
  CreatedDate?: string;
}

/** Maps the tool's status vocabulary onto the live IsApproved/IsClosed flags. */
function hasStatus(po: ListedPurchaseOrder, status: string): boolean {
  switch (status) {
    case 'pending':
      return !po.IsApproved && !po.IsClosed;
    case 'approved':
      return !!po.IsApproved && !po.IsClosed;
    case 'completed':
      return !!po.IsClosed;
    default:
      return true;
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

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const money = (label: string, value: unknown) => (isNumber(value) ? `${label}$${value}` : undefined);

/** PO number, else the first 8 characters of its ID, else "(unnumbered)". */
function poNumber(po: ListedPurchaseOrder): string {
  return (
    shown(po.PoNumber) ?? (isPresent(po.PurchaseOrderId) ? String(po.PurchaseOrderId).slice(0, 8) : '(unnumbered)')
  );
}

/** "Approved, Open"-style words for the flags IIQ sent, or undefined when it sent neither. */
function statusWords(po: ListedPurchaseOrder): string | undefined {
  const words = [
    typeof po.IsApproved === 'boolean' ? (po.IsApproved ? 'Approved' : 'Not approved') : undefined,
    typeof po.IsClosed === 'boolean' ? (po.IsClosed ? 'Closed' : 'Open') : undefined,
  ].filter((word): word is string => word !== undefined);
  return words.length ? words.join(', ') : undefined;
}

/** Budget, purchases, created, notes and ID lines shared by the row and the detail. */
function poFacts(po: ListedPurchaseOrder, indent: string): Array<string | undefined> {
  const at = (line: string | undefined) => (line === undefined ? undefined : `${indent}${line}`);
  const day = displayDay(po.CreatedDate);
  const by = shown(po.CreatedByUser?.Name);
  return [
    at(
      segments([
        money('Budget: ', po.Budget),
        money('Used: ', po.BudgetUsed),
        money('Remaining: ', po.BudgetRemaining),
      ]),
    ),
    at(
      segments([
        isNumber(po.Purchases) ? `Purchases: ${po.Purchases}` : undefined,
        money('Total cost: ', po.PurchaseTotalCosts),
      ]),
    ),
    at(day && `Created: ${day}${by ? ` by ${by}` : ''}`),
    at(shown(po.Notes) && `Notes: ${shown(po.Notes)}`),
    at(isPresent(po.PurchaseOrderId) ? `ID: ${po.PurchaseOrderId}` : undefined),
  ];
}

function poRow(po: ListedPurchaseOrder): string {
  const status = statusWords(po);
  return lines([`• PO ${poNumber(po)}${status ? ` — ${status}` : ''}`, ...poFacts(po, '  ')]);
}

function poDetail(po: ListedPurchaseOrder): string {
  const status = statusWords(po);
  return lines([`Purchase order ${poNumber(po)}`, status && `Status: ${status}`, ...poFacts(po, '')]);
}

async function purchaseOrderResult(toolName: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  switch (toolName) {
    case 'purchaseorder_get_all': {
      const pageIndex = normalizePageIndex(args.pageIndex);
      const pageSize = normalizePageSize(args.pageSize || 100);
      const $d = args.sortDirection || 'Descending';
      const readPage = (i: number) =>
        client.request<PaginatedResponse<ListedPurchaseOrder>>({
          method: 'GET',
          url: '/purchaseorders',
          params: { $p: i, $s: pageSize, $d },
        });
      const response = await readPage(pageIndex);
      return formatListPage({
        rows: response?.Items ?? [],
        total: await iiqServerTotal(response, pageIndex, readPage),
        pageIndex,
        pageSize,
        noun: 'purchase orders',
        emptyText: 'No purchase orders found.',
        render: poRow,
      });
    }

    case 'purchaseorder_search': {
      // IIQ has no PO search (POST /purchaseorders returns 405), so filter the full PO list.
      const { items, truncated } = await iiqListAll<ListedPurchaseOrder>(client, '/purchaseorders');
      const from = day(args.dateFrom);
      const to = day(args.dateTo);
      const matched = items.filter((po) => {
        const created = day(po.CreatedDate);
        return (
          matchesText(args.searchText, po.PoNumber, po.Notes) &&
          (!args.status || hasStatus(po, args.status)) &&
          (from === undefined || (created !== undefined && created >= from)) &&
          (to === undefined || (created !== undefined && created <= to))
        );
      });
      return formatListPage({
        rows: matched,
        pageIndex: normalizePageIndex(args.pageIndex),
        pageSize: normalizePageSize(args.pageSize || 20),
        noun: 'purchase orders',
        emptyText: 'No purchase orders match your search.',
        render: poRow,
        truncated,
      });
    }

    case 'purchaseorder_get': {
      const response = await client.request<{ Item?: ListedPurchaseOrder | null }>({
        method: 'GET',
        url: `/purchaseorders/${pathSegment(args.purchaseOrderId)}`,
      });
      return textResult(response?.Item ? poDetail(response.Item) : `Purchase order ${args.purchaseOrderId} not found.`);
    }

    default:
      throw new Error(`Unknown purchase order tool: ${toolName}`);
  }
}

export async function handlePurchaseOrderTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return await purchaseOrderResult(name, args ?? {}, client);
  } catch (error: any) {
    return errorResult(`Error: ${error.message}`);
  }
}
