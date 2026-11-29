#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';

// Load environment variables. quiet:true keeps dotenv's startup log off stdout: this
// process speaks MCP JSON-RPC over stdout (StdioServerTransport below), so any stray stdout
// write would corrupt the protocol stream. dotenv v17 changed the default to quiet:false, so
// set it explicitly. debug:false likewise overrides an inherited DOTENV_CONFIG_DEBUG, whose
// lines dotenv writes to stdout (Codex review).
dotenv.config({ quiet: true, debug: false });

import { IncidentIQClient } from './api/client.js';
import { ConfigError } from './config.js';
import { createToolRouter } from './router.js';

// Create server instance for IncidentIQ K-12 service management platform
const server = new Server(
  {
    name: 'mcp-incidentiq',
    version: '0.7.0',
    description: 'MCP server for IncidentIQ - The #1 K-12 service management platform',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Start the server. The client is built here, not at import, so a bad setting is reported by main().catch.
async function main() {
  // Tool list + name -> handler dispatch (see router.ts)
  const router = createToolRouter(new IncidentIQClient());
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: router.listTools() }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    return router.callTool(name, args);
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('IncidentIQ MCP Server started - Ready to support K-12 IT operations');
}

// One line, no stack: a ConfigError message is written to be safe to print; any other error may carry
// request details, so only a fixed message is shown.
main().catch((error) => {
  console.error(error instanceof ConfigError ? `Error: ${error.message}` : 'Error: server failed to start');
  process.exit(1);
});