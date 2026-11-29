import { IncidentIQClient } from './api/client.js';
import { ticketTools, handleTicketTool } from './tools/tickets.js';
import { userTools, handleUserTool } from './tools/users.js';
import { assetTools, handleAssetTool } from './tools/assets.js';
import { locationTools, handleLocationTool } from './tools/locations.js';
import { teamTools, handleTeamTool } from './tools/teams.js';
import { partsTools, handlePartsTool } from './tools/parts.js';
import { purchaseOrderTools, handlePurchaseOrderTool } from './tools/purchaseorders.js';
import { issuesTools, handleIssuesTool } from './tools/issues.js';
import { customFieldTools, handleCustomFieldTool } from './tools/customfields.js';
import { slaTools, handleSlaTool } from './tools/slas.js';
import { viewTools, handleViewTool } from './tools/views.js';
import { notificationTools, handleNotificationTool } from './tools/notifications.js';
import { analyticsTools, handleAnalyticsTool } from './tools/analytics.js';
import { errorResult, type ToolDefinition, type ToolHandler, type ToolResult } from './tools/result.js';
import { annotationsFor, TOOL_TITLES } from './tools/metadata.js';
import { constrainSchema, validateArgs } from './tools/validate.js';

export type { ToolDefinition, ToolResult } from './tools/result.js';

interface Route {
  prefix: string;
  tools: ToolDefinition[];
  handle: ToolHandler;
}

const testConnectionTool: ToolDefinition = {
  name: 'test_connection',
  description: 'Test connection to IncidentIQ API and verify authentication for your K-12 district',
  inputSchema: { type: 'object', properties: {}, required: [] },
};

/** True when a handler already produced an MCP `{ content: [...] }` result. */
function isToolResult(value: unknown): value is ToolResult {
  return typeof value === 'object' && value !== null && Array.isArray((value as ToolResult).content);
}

function text(value: string): ToolResult {
  return { content: [{ type: 'text', text: value }] };
}

/** Wraps a handler so raw data is JSON-encoded, an MCP result passes through unchanged, and errors become text. */
function wrapped(handle: ToolHandler): ToolHandler {
  return async (name, args) => {
    try {
      const result = await handle(name, args);
      return isToolResult(result) ? result : text(JSON.stringify(result, null, 2));
    } catch (error: any) {
      return errorResult(`Error: ${error.message}`);
    }
  };
}

/** The MCP-facing surface of the router: the advertised tools and one entry point for calls. */
export interface ToolRouter {
  listTools(): ToolDefinition[];
  routeFor(name: string): string | undefined;
  callTool(name: string, args: any): Promise<ToolResult>;
}

/** Builds the tool list and the name -> handler dispatch for the MCP server. */
export function createToolRouter(client: IncidentIQClient = new IncidentIQClient()): ToolRouter {
  // Each prefix must match the tool names its module advertises (e.g. `parts_*`, `issues_*`).
  const routes: Route[] = [
    { prefix: 'ticket_', tools: ticketTools, handle: wrapped((n, a) => handleTicketTool(n, a, client)) },
    { prefix: 'user_', tools: userTools, handle: wrapped((n, a) => handleUserTool(n, a, client)) },
    { prefix: 'asset_', tools: assetTools, handle: wrapped((n, a) => handleAssetTool(n, a, client)) },
    { prefix: 'location_', tools: locationTools, handle: wrapped((n, a) => handleLocationTool(n, a, client)) },
    { prefix: 'team_', tools: teamTools, handle: wrapped((n, a) => handleTeamTool(n, a, client)) },
    { prefix: 'parts_', tools: partsTools, handle: wrapped((n, a) => handlePartsTool(n, a, client)) },
    {
      prefix: 'purchaseorder_',
      tools: purchaseOrderTools,
      handle: wrapped((n, a) => handlePurchaseOrderTool(n, a, client)),
    },
    { prefix: 'issues_', tools: issuesTools, handle: wrapped((n, a) => handleIssuesTool(n, a, client)) },
    { prefix: 'customfield_', tools: customFieldTools, handle: wrapped((n, a) => handleCustomFieldTool(n, a, client)) },
    { prefix: 'sla_', tools: slaTools, handle: wrapped((n, a) => handleSlaTool(n, a, client)) },
    { prefix: 'view_', tools: viewTools, handle: wrapped((n, a) => handleViewTool(n, a, client)) },
    {
      prefix: 'notification_',
      tools: notificationTools,
      handle: wrapped((n, a) => handleNotificationTool(n, a, client)),
    },
    { prefix: 'analytics_', tools: analyticsTools, handle: wrapped((n, a) => handleAnalyticsTool(n, a, client)) },
  ];

  async function testConnection(): Promise<ToolResult> {
    try {
      const result = await client.testConnection();
      return result.connected
        ? text(
            `✅ Connected to IncidentIQ\nDistrict: ${result.districtName || 'Unknown'}\nAPI Base URL: ${client.settings.baseUrl}`,
          )
        : errorResult(`❌ Connection failed: ${result.error}\nPlease check your API key and base URL configuration.`);
    } catch (error: any) {
      return errorResult(`Connection error: ${error.message}`);
    }
  }

  // Advertised schemas carry the GUID patterns and paging bounds that callTool enforces (Spec A, C2), plus
  // each tool's title and behaviour hints (D17).
  const tools = [testConnectionTool, ...routes.flatMap((route) => route.tools)].map((tool) => ({
    ...constrainSchema(tool),
    title: TOOL_TITLES[tool.name],
    annotations: annotationsFor(tool.name),
  }));
  const byName = new Map(tools.map((tool) => [tool.name, tool]));

  return {
    listTools(): ToolDefinition[] {
      return tools;
    },

    /** Returns the route prefix that would handle `name`, or undefined when no route claims it. */
    routeFor(name: string): string | undefined {
      if (name === testConnectionTool.name) return testConnectionTool.name;
      return routes.find((route) => name.startsWith(route.prefix))?.prefix;
    },

    async callTool(name: string, args: any): Promise<ToolResult> {
      // A routed name with no advertised schema (e.g. a removed tool) skips validation and reaches its
      // module, which answers "Unknown ... tool" without a request.
      const tool = byName.get(name);
      let checked = args;
      if (tool) {
        const result = validateArgs(tool, args);
        if (!result.ok) return errorResult(result.message);
        checked = result.args;
      }
      if (name === testConnectionTool.name) return testConnection();
      const route = routes.find((r) => name.startsWith(r.prefix));
      if (!route) throw new Error(`Unknown tool: ${name}`);
      return (await route.handle(name, checked)) as ToolResult;
    },
  };
}
