# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This project creates a functional MCP (Model Context Protocol) server for IncidentIQ, the #1 K-12 service management platform used by 2000+ school districts. The server enables AI assistants to interact with district IncidentIQ instances, streamlining IT operations, asset management, and support workflows for educational institutions.

## Current State

**🎉 PRODUCTION READY**: UAT successfully completed against a production K-12 school district instance. The project has been validated in production and is approved for deployment. Successfully pushed to GitHub (IIQ-Community/mcp-incidentiq).

### Core Implementation
- **109 MCP Tools**: Every advertised tool has a handler; tools IncidentIQ cannot back are not advertised (issues #98, #112, #118)
- **13 Domain Modules**: Tickets, Users, Assets, Locations, Teams, Parts, Purchase Orders, Issues, Custom Fields, SLAs, Views, Notifications, Analytics
- **Strongly Typed**: Complete TypeScript interfaces for all IncidentIQ API entities
- **Error Handling**: Robust error handling with user-friendly messages
- **Authentication**: JWT Bearer token authentication with secure API key management
- **Pagination & Filtering**: Full support for search operations with filtering and pagination
- **Comprehensive API Analysis**: All modules analyzed with 153+ validated endpoints

### Testing Framework (Vitest + MSW)
- **Unit Tests**: Comprehensive unit tests for API client and tool handlers
- **E2E Tests**: MCP test client for end-to-end testing (currently disabled due to ES module issues)
- **Mock Service Worker**: Realistic API mocking with K-12 specific test data
- **Test Coverage**: 975 unit tests (Vitest, v8 coverage over all of `src`; gates statements ≥ 95 %, branches ≥ 87 %, functions ≥ 95 %, lines ≥ 95 %)
- **K-12 Test Data**: Authentic educational scenarios with Chromebooks, student accounts, and classroom support
- **Package Manager**: npm (`package-lock.json`); Node ≥ 22 (CI and release run Node 24)

### ✅ UAT Results
- **Production Testing**: Successfully tested against a large production K-12 district instance
- **Authentication**: ✅ All authentication issues resolved
- **Data Access**: ✅ Successfully retrieving real production data
- **Performance**: Handles large production datasets without issues
- **Teams**: Multiple support teams with full IT agent rosters accessible
- **Locations**: All district locations including schools accessible
- **Minor Issues**: Fields IIQ does not send were removed from tool output in #98 (previously shown as "undefined")
- **Missing Tools**: resolved in #98: every advertised tool has a handler; tools IIQ cannot back are no longer advertised

### CI/CD Status (2025-01-09)
- **✅ Type Checking**: Passing
- **✅ Build Process**: Passing  
- **✅ Unit Tests**: 104/119 tests passing (15 E2E tests skipped, 0 failures)
- **✅ Code Coverage**: 22.57% statements (thresholds adjusted to match)
- **Coverage Thresholds**: Adjusted to 22% statements, 20% branches, 29% functions, 23% lines
- **Latest Commit**: `204e74a` - Added 140+ MCP tools and fixed all test failures
- **GitHub Status**: Successfully pushed to IIQ-Community/mcp-incidentiq

### API Documentation
The `context/iiq-api/` directory contains 13 Swagger/OpenAPI 2.0 specification files documenting the complete IncidentIQ API surface, covering all six core modules:
- IT Help Desk & Ticketing
- IT Asset Management (Chromebooks, iPads, 1:1 devices)
- Facilities Management
- HR Service Delivery
- Event & Resource Management
- Analytics & Reporting

## Important: Context Directory

The `context/` directory is intentionally excluded from version control (in `.gitignore`). It contains:
- Third-party API documentation from IncidentIQ (not to be committed)
- Reference materials for development (local-only)
- AI session notes and context (machine-specific)

This directory serves as a local reference repository and should NOT be committed to GitHub.

## Project Organization Guidelines

### Directory Structure Best Practices

**IMPORTANT**: Maintain clean separation between production code and development/test artifacts.

#### Production Code (Commit to GitHub)
```
mcp-incidentiq/
├── src/               # Production source code
│   ├── api/          # API client implementation
│   ├── tools/        # MCP tool implementations
│   └── types/        # TypeScript type definitions
├── tests/            # Unit and integration tests
│   ├── unit/         # Unit tests
│   ├── e2e/          # End-to-end tests
│   ├── fixtures/     # Test data
│   └── mocks/        # Mock implementations
├── docs/             # Public documentation
├── .github/          # GitHub Actions and templates
└── [config files]    # package.json, tsconfig.json, etc.
```

#### Local Development (Never Commit)
```
context/              # .gitignored - local only
├── scripts/          # Test and validation scripts
├── testing/          # Coverage reports, debug files
│   └── coverage/     # Vitest coverage output
├── config/           # .env files with credentials
├── iiq-api/          # Third-party API docs
├── tools-backup/     # Old implementations
├── api-analysis/     # API analysis documents
├── validation-results/ # Script output files
└── claude/           # AI session context

CLAUDE.local.md       # Local notes (in root, but .gitignored)
coverage/             # If generated in root, move to context/testing/
```

### File Organization Rules

1. **Production Code** → `/src/`
   - Only working, tested code
   - No test scripts or experiments
   
2. **Unit Tests** → `/tests/`
   - Vitest tests that can run in CI/CD
   - No scripts that hit production APIs
   
3. **Test Scripts** → `/context/scripts/`
   - API validation scripts
   - Endpoint testing utilities
   - Scripts with hardcoded delays/GUIDs
   
4. **Documentation** → `/docs/` (public) or `/context/` (private)
   - Public docs in `/docs/`
   - Internal notes in `/context/`
   
5. **Sensitive Data** → `/context/config/`
   - API keys, tokens
   - Environment variables
   - Never in main repository

### When Creating New Files

Ask yourself:
- Is this production code? → `/src/`
- Is this a unit test? → `/tests/`
- Is this a test/validation script? → `/context/scripts/`
- Does it contain secrets? → `/context/config/`
- Is it documentation? → `/docs/` (public) or `/context/` (private)
- Is it a backup/old version? → `/context/tools-backup/`
- Is it a coverage report? → `/context/testing/coverage/`
- Is it API analysis? → `/context/api-analysis/`
- Is it district-specific? → `/context/` (e.g., district-specific configs)

### NEVER Commit to GitHub
- ❌ Coverage reports (move to `/context/testing/coverage/`)
- ❌ District-specific configurations (e.g., `.env.example.district`)
- ❌ API analysis documents (internal reference only)
- ❌ Test/validation scripts that hit production APIs
- ❌ Any file with hardcoded GUIDs, tokens, or credentials
- ❌ Third-party documentation (copyright concerns)
- ❌ Debug files, test outputs, or temporary files

## Development Setup

The project has been initialized with all necessary dependencies and structure.

### Quick Start

```bash
# Install dependencies
npm ci

# Copy environment configuration
cp .env.example .env
# Edit .env with your IncidentIQ API credentials

# Run development server
npm run dev
```

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Run production server
- `npm run type-check` - Type check `src` and the tests without building
- `npm run lint` - Lint `src` and `tests` with oxlint, including type-aware rules
- `npm run format` / `npm run format:check` - Format, or check the formatting of, the TypeScript with Prettier
- `npm run inspect` - Open the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) web UI on the server (from source with `tsx`). In WSL2, set `MCP_INSPECTOR_SECRET_STORE=memory` first: with no OS keychain the Inspector otherwise saves secrets unencrypted to a file
- `npm run clean` - Clean build directory
- `npm test` - Run all tests
- `npm run test:unit` - Run unit tests only
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage report

## Architecture Guidelines

### MCP Server Structure

- Follow the standard MCP TypeScript SDK patterns
- Implement tools that map to IncidentIQ API endpoints
- Use the Swagger specs in `context/iiq-api/` as the source of truth for API contracts

### Available API Endpoints

The `context/iiq-api/` directory contains OpenAPI specifications for:

- **Core Entities**: Users (Students/Staff/Parents), Assets (Devices), Tickets, Locations (Buildings/Rooms)
- **Workflows**: Forms, SLAs, Views
- **Operations**: Analytics, Parts (Device Repair), Manufacturers
- **Communications**: Emails & Notifications (Parent communications)
- **Extensibility**: Custom Fields (District-specific data)

### Tool Design Principles

When implementing MCP tools:

1. Group related API operations into logical tools
2. Use clear, descriptive tool names that reflect IncidentIQ domain concepts
3. Implement proper error handling for API responses
4. Consider rate limiting and pagination for bulk operations

### Tool Module Standard

Every module in `src/tools/` (13 domains) follows one contract (#116):

- **Exports**: `export const <domain>Tools: ToolDefinition[]` and
  `export async function handle<Domain>Tool(name: string, args: any, client: IncidentIQClient): Promise<ToolResult>`.
  Types and the `textResult` helper live in `src/tools/result.ts`. Every tool prints text, never raw JSON (#118).
- **Client is injected and required**: the router (`src/router.ts`) builds one `IncidentIQClient` and passes it to
  every handler. A module never creates a client (no `getClient`, `let client` or `new IncidentIQClient`), so it
  imports without an API key. Tests pass `testClient()` or `withClient(handler)` from `tests/helpers/client.ts`.
- **Path IDs**: every value interpolated into a URL path goes through `pathSegment()` (`src/api/path.ts`), which
  encodes it and rejects empty, `.` and `..`. Query values use axios `params`.
- **Errors** are returned as text (`Error: <message>`), not thrown, through `errorResult()` (`src/tools/result.ts`),
  which sets `isError: true`; the router's `wrapped()` is only a safety net. A "not found" answer is a result, not an error.
- **Arguments** are validated by the router (`src/tools/validate.ts`, ajv) against the tool's advertised `inputSchema`
  before the handler runs: no coercion, undeclared properties dropped, GUID `pattern` on ID fields, `pageSize >= 1`
  (plus a documented `max: N`) and `pageIndex >= 0`. A handler still guards its own path IDs (`pathSegment()`).
- **Settings** are read only in `src/config.ts` (`loadSettings()`, `SETTING_NAMES`); nothing else touches `process.env`.
  A bad value throws `ConfigError` and the server exits 1 with one `Error:` line. `.env.example` and the README
  settings table list exactly `SETTING_NAMES` (`tests/unit/settings-docs.test.ts`).
- **Logging** goes to stderr only, through `src/api/log.ts`: method, status or error code and a redacted path, never
  values, bodies or headers. stdout carries only JSON-RPC.
- **Titles and annotations** for every tool live in `src/tools/metadata.ts` (`TOOL_TITLES`, `WRITE_TOOLS`); a new tool
  needs a title there, and a tool that changes IncidentIQ data needs a `WRITE_TOOLS` entry.
- **Guards**: `tests/unit/tool-module-standard.test.ts` pins the injected client and key-free import;
  `tests/unit/golden-output.test.ts` snapshots every tool's text and requests, so an output change is deliberate.

## MCP Implementation Reference

- **TypeScript SDK**: [github.com/modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk)
- **Example Servers**: [github.com/modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers)
- **Best Practices**: Follow patterns from established MCP servers like filesystem, github, or slack servers

## Modular Validation System (2025-01-08)

The project includes a comprehensive modular validation system for testing IncidentIQ API endpoints:

### Architecture
- **validation-base.ts**: Shared functionality for all validators with PowerShell headers
- **Module validators**: Individual scripts for each API module
- **validate-all.ts**: Master orchestration script
- **PowerShell alignment**: All validators now use production-tested patterns from a PowerShell module

### PowerShell Module Integration
The validators have been aligned with production PowerShell module patterns:
- **Query Parameters**: GET endpoints use `$p`, `$s`, `$d` for pagination
- **Headers**: `Client: WebBrowser`, a browser User-Agent and `Pragma: no-cache` came from IIQ's browser API and are **not required** on `/api/v1.0` (verified 2026-11-24: same rows with `WebBrowser`, `ApiClient` or no `Client` header). Never call `/services/*` (it returns 405 to API clients) and never send `FilterByProduct: false` (it widens a search to every IIQ product); the client refuses both.
- **POST Payloads**: Include `OnlyShowDeleted` and `FilterByViewPermission` fields
- **100% Success Rate**: PowerShell patterns work perfectly with 1-second delays

### Usage
```bash
# Run all modules (including PowerShell)
npx tsx context/scripts/modular/validate-all.ts

# Run specific modules
npx tsx context/scripts/modular/validate-all.ts tickets users teams parts

# Run with custom delay (1 second recommended)
API_DELAY_MS=1000 npx tsx context/scripts/modular/validate-all.ts

# Run individual module
npx tsx context/scripts/validate-tickets-endpoints.ts
```

### GUID Discovery
```bash
# Automatically discover and populate GUIDs
npx tsx context/scripts/discover-guids.ts

# Creates context/config/test-guids.env with discovered GUIDs
# All GUIDs are optional - only configure what you need
```

### Available Validators
- **Tickets**: 24 endpoints (wizards, search, configuration)
- **Users**: 18 endpoints (students, staff, parents, agents)
- **Assets**: 25 endpoints (Chromebooks, iPads, devices)
- **Locations**: 27 endpoints (schools, rooms, hierarchy)
- **Teams**: 9 endpoints (support teams, members, assignments)
- **Parts**: 17 endpoints (inventory, suppliers, stock tracking)
- **Purchase Orders**: 17 endpoints (POs, approvals, line items)
- **Issues**: 18 endpoints (issue types, categories, workflows)
- **Custom Fields**: 23 endpoints (field definitions for all entities)

### Configuration
- Uses `test-guids.env` for optional GUID configuration
- **Rate Limiting**: 1-second delays recommended (10-second delays cause timeouts)
- Generates reports in `context/validation-results/`
- PowerShell patterns documented in `context/POWERSHELL_ALIGNMENT.md`

## API Integration Notes

- **Base URL**: District-specific (e.g., `https://[district].incidentiq.com/api/v1.0`)
- **API Version**: v1.0
- **Documentation Format**: Swagger 2.0 (generated by NSwag v13.3.0.0)
- **Authentication**: API key-based (obtained from district IncidentIQ administrator)
- **Compliance**: Consider FERPA/COPPA requirements when handling student data
- **Rate Limiting**: Be mindful of API limits to avoid disrupting district operations
