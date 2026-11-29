/**
 * SLA Management Tools for IncidentIQ
 * Service Level Agreement tracking and compliance
 */

import type { IncidentIQClient } from '../api/client.js';
import { isPresent, lines, shown } from '../api/format.js';
import { errorResult, textResult, type ToolDefinition, type ToolResult } from './result.js';

/** MCP tool definitions for SLA tracking. */
export const slaTools: ToolDefinition[] = [
  {
    name: 'sla_list',
    description: 'Get list of all configured SLAs in the system',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'sla_get_metrics',
    description: 'Get all SLA metrics for performance tracking',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'sla_get_metric_types',
    description: 'Get available SLA metric types (Response Time, Resolution Time, Custom Time)',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'sla_get_ticket_status',
    description: 'Get SLA compliance status for a specific ticket',
    inputSchema: {
      type: 'object',
      required: ['ticket_id'],
      properties: {
        ticket_id: {
          type: 'string',
          description: 'The GUID of the ticket to check SLA status',
        },
      },
    },
  },
];

interface Sla {
  SlaId?: string;
  Name?: string;
  IsActive?: boolean;
  Description?: string;
}
interface SlaMetric {
  MetricId?: string;
  Name?: string;
  Value?: number;
  Unit?: string;
}
interface SlaMetricType {
  MetricTypeId?: string;
  Name?: string;
}

const nameOf = (value: unknown): string => shown(value) ?? '(unnamed)';
const idLine = (id: unknown): string | undefined => (isPresent(id) ? `  ID: ${String(id)}` : undefined);

/** `Title (n):` then the rows, or `emptyText` when there are none. */
function listText<T>(rows: T[], title: string, emptyText: string, render: (row: T) => string): ToolResult {
  return textResult(rows.length ? `${title} (${rows.length}):\n\n${rows.map(render).join('\n\n')}` : emptyText);
}

function slaRow(sla: Sla): string {
  const state = typeof sla.IsActive === 'boolean' ? ` — ${sla.IsActive ? 'Active' : 'Inactive'}` : '';
  return lines([
    `• ${nameOf(sla.Name)}${state}`,
    shown(sla.Description) && `  Description: ${shown(sla.Description)}`,
    idLine(sla.SlaId),
  ]);
}

function metricRow(metric: SlaMetric): string {
  // Value and Unit print independently: each only when IIQ sent it.
  const value = typeof metric.Value === 'number' && Number.isFinite(metric.Value) ? String(metric.Value) : undefined;
  const summary = [value, shown(metric.Unit)].filter((part) => part !== undefined).join(' ');
  return lines([`• ${nameOf(metric.Name)}${summary ? ` — ${summary}` : ''}`, idLine(metric.MetricId)]);
}

function metricTypeRow(type: SlaMetricType): string {
  return lines([`• ${nameOf(type.Name)}`, idLine(type.MetricTypeId)]);
}

/**
 * D2 (#118): a ticket has an SLA only when its record carries a present scalar field besides TicketId.
 * IIQ answers `{ Item: { TicketId } }` for tickets without one, so that must read as "no SLA".
 */
export function formatTicketSla(ticketId: string, record: Record<string, unknown> | null): ToolResult {
  const fields = Object.entries(record ?? {})
    .filter(([key, value]) => key !== 'TicketId' && isPresent(value))
    .sort(([a], [b]) => a.localeCompare(b));
  if (!fields.length) return textResult(`No SLA assigned to ticket ${ticketId}.`);
  const body = fields
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value.trim() : String(value)}`)
    .join('\n');
  return textResult(`SLA for ticket ${ticketId}:\n${body}`);
}

async function slaResult(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  switch (name) {
    case 'sla_list':
      return listText<Sla>(await client.getSLAs(), 'SLAs', 'No SLAs configured.', slaRow);
    case 'sla_get_metrics':
      return listText<SlaMetric>(await client.getSLAMetrics(), 'SLA metrics', 'No SLA metrics found.', metricRow);
    case 'sla_get_metric_types':
      return listText<SlaMetricType>(
        await client.getSLAMetricTypes(),
        'SLA metric types',
        'No SLA metric types found.',
        metricTypeRow,
      );
    case 'sla_get_ticket_status':
      if (!args.ticket_id) throw new Error('ticket_id is required');
      return formatTicketSla(args.ticket_id, await client.getTicketSLA(args.ticket_id));
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleSlaTool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult> {
  try {
    return await slaResult(name, args ?? {}, client);
  } catch (error: any) {
    return errorResult(`Error: ${error.message}`);
  }
}
