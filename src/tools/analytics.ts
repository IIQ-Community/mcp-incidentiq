/**
 * ANALYTICS TOOLS (context/iiq-api/Analytics.json)
 *
 * Asset-verification breakdowns and the analytics report catalog. Live responses are
 * `{ ItemCount, Items }` with no Paging, and IIQ ignores `$p`/`$s` (probe 2026-11-24).
 * No documented endpoint returns report values, and audit-policy/schedule IDs have no
 * documented source, so those tools are not offered (#112).
 */

import type { IncidentIQClient } from '../api/client.js';
import { GUID } from '../api/lookups.js';
import { formatListPage } from '../api/paging.js';
import { pathSegment } from '../api/path.js';
import { PaginatedResponse } from '../types/common.js';
import { errorResult, type ToolDefinition, type ToolResult } from './result.js';

// Analytics-specific types
export interface AnalyticsDataPoint {
  Name: string;
  Value: number;
  Id: string;
  Date?: string;
  Meta?: any;
}

export interface AnalyticsReport {
  ReportId: string;
  SiteId?: string;
  ProductId: string;
  Name: string;
  Subtitle?: string;
  ReportKey?: string;
  IsSidebarVisible: boolean;
  DisplayOrder: number;
  Meta?: any;
}

export interface ReportElement {
  ReportElementId: string;
  ReportId: string;
  ReportKey?: string;
  ReportElementTypeId: string;
  Name: string;
  Subtitle?: string;
  ElementKey?: string;
  HasDefinitionPrimary: boolean;
  HasDefinitionSecondary: boolean;
  DefaultDisplayOrder?: number;
  DefaultSizeX: number;
  DefaultSizeY: number;
  Icon?: string;
  About?: string;
  Meta?: any;
}

type TextResult = { content: Array<{ type: 'text'; text: string }> };
const text = (body: string): TextResult => ({ content: [{ type: 'text', text: body }] });

const count = (n: number) => n.toLocaleString('en-US');
const assets = (n: number) => `${count(n)} asset${n === 1 ? '' : 's'}`;
/** True when IIQ sent a usable numeric count; anything else is shown as unavailable, never as 0. */
const hasCount = (point: AnalyticsDataPoint) => typeof point.Value === 'number' && Number.isFinite(point.Value);
const sumOf = (points: AnalyticsDataPoint[]) =>
  points.reduce((sum, point) => sum + (hasCount(point) ? point.Value : 0), 0);
/** Counted points largest first (ties by name), then points without a count; sorts a copy. */
const byCountDesc = (points: AnalyticsDataPoint[]) =>
  [...points].sort(
    (a, b) =>
      Number(hasCount(b)) - Number(hasCount(a)) ||
      (hasCount(a) && hasCount(b) ? b.Value - a.Value : 0) ||
      String(a.Name).localeCompare(String(b.Name)),
  );
const missingCount = (points: AnalyticsDataPoint[]) => points.filter((point) => !hasCount(point)).length;
const pointsWithout = (n: number) => `${n} point${n === 1 ? '' : 's'} without a count`;

/**
 * The total, said honestly: a plain total when every point has a count, a "counted" total when
 * some do not, and no total at all when none do. `unit` renders the number (with or without "assets").
 */
function totalLabel(points: AnalyticsDataPoint[], unit: (n: number) => string): string {
  const missing = missingCount(points);
  if (missing === 0) return unit(sumOf(points));
  if (missing === points.length) return `no counts available; ${pointsWithout(missing)}`;
  return `${unit(sumOf(points))} counted; ${pointsWithout(missing)}`;
}

/** `• <Name>: <count> assets (<share>%)`; no share at total 0, and "of counted" when the total is partial. */
function breakdownRow(point: AnalyticsDataPoint, total: number, partial: boolean): string {
  if (!hasCount(point)) return `• ${point.Name}: count unavailable`;
  const share = total > 0 ? ` (${((point.Value / total) * 100).toFixed(1)}%${partial ? ' of counted' : ''})` : '';
  return `• ${point.Name}: ${assets(point.Value)}${share}`;
}
const breakdownRows = (points: AnalyticsDataPoint[]) => {
  const total = sumOf(points);
  const partial = missingCount(points) > 0;
  return byCountDesc(points).map((point) => breakdownRow(point, total, partial));
};

async function readPoints(client: IncidentIQClient, url: string): Promise<AnalyticsDataPoint[]> {
  const response = await client.request<PaginatedResponse<AnalyticsDataPoint>>({ method: 'GET', url });
  return response?.Items ?? [];
}

const BREAKDOWNS: Record<string, { url: string; title: string; emptyText: string }> = {
  analytics_asset_audit_coverage: {
    url: '/analytics/assets/by-audit-policy-coverage',
    title: 'Asset Audit Policy Coverage',
    emptyText: 'No audit policy coverage data available.',
  },
  analytics_asset_audit_status: {
    url: '/analytics/assets/by-audit-status',
    title: 'Asset Audit Status',
    emptyText: 'No audit status data available.',
  },
  analytics_asset_verification_type: {
    url: '/analytics/assets/by-verification-type',
    title: 'Asset Verification by Type',
    emptyText: 'No verification type data available.',
  },
};

const titleOf = (report: { Name: string; Subtitle?: string }) =>
  `${report.Name}${report.Subtitle ? ` — ${report.Subtitle}` : ''}`;

/** A report's elements by DefaultDisplayOrder then Name: name, subtitle and About only (no layout GUIDs). */
function renderElements(result: PromiseSettledResult<PaginatedResponse<ReportElement>>): string {
  if (result.status === 'rejected') return `Elements: unavailable (${result.reason?.message ?? 'request failed'})`;
  const elements = result.value?.Items ?? [];
  if (elements.length === 0) return 'No elements.';
  const rows = [...elements]
    .sort(
      (a, b) =>
        (a.DefaultDisplayOrder ?? 0) - (b.DefaultDisplayOrder ?? 0) || String(a.Name).localeCompare(String(b.Name)),
    )
    .map((element) => `• ${titleOf(element)}${element.About ? `\n  ${element.About}` : ''}`);
  return `Elements (${elements.length}):\n${rows.join('\n')}`;
}

export const analyticsTools: ToolDefinition[] = [
  // Asset Auditing Analytics
  {
    name: 'analytics_asset_audit_coverage',
    description: 'Get breakdown of asset counts by audit policy coverage',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'analytics_asset_audit_status',
    description: 'Get breakdown of asset counts by audit status',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'analytics_asset_verification_location',
    description:
      'Get asset counts by verification location: every location, largest first, with its share of all verified assets. Paged client-side.',
    inputSchema: {
      type: 'object',
      properties: {
        pageSize: { type: 'number', description: 'Results per page (default: 25)' },
        pageIndex: { type: 'number', description: 'Page number (0-based)' },
      },
      required: [],
    },
  },
  {
    name: 'analytics_asset_verification_type',
    description: 'Get breakdown of asset counts by verification type',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  // Reports Management
  {
    name: 'analytics_list_reports',
    description: 'List every analytics report (name, subtitle, key and ID). Use an ID with analytics_get_report.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'analytics_get_report',
    description:
      "Get an analytics report's details and its elements (name, subtitle, description). IncidentIQ's API returns the report layout, not its values.",
    inputSchema: {
      type: 'object',
      properties: {
        reportId: {
          type: 'string',
          description: 'The Report ID (GUID) from analytics_list_reports',
        },
      },
      required: ['reportId'],
    },
  },
];

export async function handleAnalyticsTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    switch (name) {
      // Asset-verification breakdowns (N7): count, share and total, largest first.
      case 'analytics_asset_audit_coverage':
      case 'analytics_asset_audit_status':
      case 'analytics_asset_verification_type': {
        const breakdown = BREAKDOWNS[name];
        const points = await readPoints(client, breakdown.url);
        if (points.length === 0) return text(breakdown.emptyText);
        return text(`${breakdown.title} (${totalLabel(points, assets)}):\n\n${breakdownRows(points).join('\n')}`);
      }

      // N5: every location, largest first, paged client-side (IIQ ignores $p/$s here).
      case 'analytics_asset_verification_location': {
        const points = await readPoints(client, '/analytics/assets/by-verification-location');
        const total = sumOf(points);
        const partial = missingCount(points) > 0;
        return formatListPage({
          rows: byCountDesc(points),
          pageIndex: args?.pageIndex,
          pageSize: args?.pageSize ?? 25,
          noun: 'locations',
          emptyText: 'No verification location data available.',
          render: (point) => breakdownRow(point, total, partial),
          renderPage: (page) =>
            `Total assets verified: ${totalLabel(points, count)}\n\n${page.map((point) => breakdownRow(point, total, partial)).join('\n')}`,
        });
      }

      // N8: the whole catalog (IIQ returns it in one response), by DisplayOrder then Name.
      case 'analytics_list_reports': {
        const response = await client.request<PaginatedResponse<AnalyticsReport>>({
          method: 'GET',
          url: '/analytics/reports',
        });
        const reports = response?.Items ?? [];
        if (reports.length === 0) return text('No analytics reports available.');
        const rows = [...reports]
          .sort((a, b) => (a.DisplayOrder ?? 0) - (b.DisplayOrder ?? 0) || String(a.Name).localeCompare(String(b.Name)))
          .map((report) => `• ${titleOf(report)}\n  Key: ${report.ReportKey || 'N/A'} | ID: ${report.ReportId}`);
        return text(`Analytics Reports (${reports.length}):\n\n${rows.join('\n\n')}`);
      }

      // N3 + N6: report details with its elements; the ID must be a GUID before any request.
      case 'analytics_get_report': {
        const reportId: unknown = args?.reportId;
        // typeof first: RegExp.test coerces, so ['<guid>'] would otherwise pass.
        if (typeof reportId !== 'string' || !GUID.test(reportId)) {
          return errorResult('reportId must be a report GUID (use analytics_list_reports)');
        }
        const id = pathSegment(reportId);
        // allSettled: an elements failure must not discard a successful detail.
        const [detail, elements] = await Promise.allSettled([
          client.request<{ Item?: AnalyticsReport }>({ method: 'GET', url: `/analytics/reports/${id}` }),
          client.request<PaginatedResponse<ReportElement>>({ method: 'GET', url: `/analytics/reports/elements/${id}` }),
        ]);
        if (detail.status === 'rejected') {
          // IIQ answers an unknown report ID with 500 (probe 2026-11-24); other failures use the shared path.
          if (detail.reason?.response?.status === 500) {
            // Flagged: a 500 may also be an outage, so a client must not read it as a clean answer (Codex review).
            return errorResult(
              `No report found for ID ${reportId} (IncidentIQ returned 500); use analytics_list_reports for valid IDs.`,
            );
          }
          throw detail.reason;
        }
        const report = detail.value?.Item;
        if (!report) {
          const missing = `No report found for ID ${reportId}; use analytics_list_reports for valid IDs.`;
          // A failed elements request means the lookup was incomplete, so the answer is not clean (Codex review).
          return elements.status === 'rejected' ? errorResult(missing) : text(missing);
        }
        const details = `Report: ${titleOf(report)}\nKey: ${report.ReportKey || 'N/A'} | Display Order: ${report.DisplayOrder} | Sidebar Visible: ${report.IsSidebarVisible ? 'Yes' : 'No'}\nID: ${report.ReportId}`;
        const body = `${details}\n\n${renderElements(elements)}`;
        // The details are kept, but a failed elements request is still a failed call (Codex review).
        return elements.status === 'rejected' ? errorResult(body) : text(body);
      }

      default:
        return errorResult(`Error: Unknown analytics tool "${name}".`);
    }
  } catch (error: any) {
    // Check if it's a 404 (endpoint doesn't exist)
    if (error.response?.status === 404) {
      return errorResult(
        `Analytics endpoint not available. This may require specific permissions or module licensing.\n\nError: ${error.response?.data?.Message || 'Endpoint not found'}`,
      );
    }

    return errorResult(`Error: ${error.message}`);
  }
}
