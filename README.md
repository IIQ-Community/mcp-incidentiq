<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/branding/iiq-mark-dark.svg">
    <img src="docs/branding/iiq-mark.svg" alt="IIQ Community" width="128" height="128">
  </picture>
</p>

# IncidentIQ MCP Server

> Model Context Protocol server for IncidentIQ - The #1 K-12 service management platform

[![CI](https://github.com/IIQ-Community/mcp-incidentiq/actions/workflows/ci.yml/badge.svg)](https://github.com/IIQ-Community/mcp-incidentiq/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/IIQ-Community/mcp-incidentiq?sort=semver)](https://github.com/IIQ-Community/mcp-incidentiq/releases/latest)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg)](https://conventionalcommits.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Node Version](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org)
[![MCP SDK](https://img.shields.io/github/package-json/dependency-version/IIQ-Community/mcp-incidentiq/@modelcontextprotocol/sdk?label=MCP%20SDK)](https://github.com/modelcontextprotocol/typescript-sdk)

## Overview

The IncidentIQ MCP Server enables AI assistants like Claude to interact with K-12 school district IncidentIQ instances, streamlining IT operations, asset management, and support workflows for educational institutions.

IncidentIQ is the #1 K-12 service management platform, used by over 2000 school districts across the United States. This MCP server provides seamless integration with IncidentIQ's comprehensive API, allowing AI assistants to:

- 🎫 **Manage IT help desk tickets** - Search, view, update status, set urgency/sensitivity, manage assignments
- 💻 **Track technology assets** - Search and manage Chromebooks, iPads, and other devices
- 👥 **Look up users** - Find students, staff, and parents in the district system
- 🏫 **Navigate locations** - Access building and room information
- 👪 **Coordinate teams** - View IT support teams and their members
- 🔧 **Manage repairs** - Track parts inventory, purchase orders, and device repair workflows

## Features

### 📊 Comprehensive API Coverage

**109 MCP tools**: 108 across 13 registered domain modules plus `test_connection`, all wired into the server and validated against a production K-12 district instance. Every advertised tool has a handler, and tools IncidentIQ cannot back (no endpoint, no data) are not advertised.

| Module | Status | Tools |
|--------|--------|-------|
| Tickets | ✅ Registered | 15 |
| Assets | ✅ Registered | 14 |
| Users | ✅ Registered | 11 |
| Locations | ✅ Registered | 11 |
| Teams | ✅ Registered | 4 |
| Parts | ✅ Registered | 11 |
| Purchase Orders | ✅ Registered | 3 |
| Issues | ✅ Registered | 6 |
| Custom Fields | ✅ Registered | 12 |
| SLAs | ✅ Registered | 4 |
| Views | ✅ Registered | 5 |
| Notifications | ✅ Registered | 6 |
| Analytics | ✅ Registered | 6 |

### Available MCP Tools

#### 🔌 Connection (1 tool)
- `test_connection` - Check that the server can reach your IncidentIQ instance and that the API key is accepted

#### 🎫 Ticket Management (15 tools)

**Search & List Operations**
- `ticket_search` - Search tickets with text, pagination, and facet filters: `statusIds`, `agentIds`, `agentEmails` (any domain), `teamIds`, `locationIds`. Multiple values within a facet match ANY (OR); different facets are combined with AND. Status filtering scans a bounded number of pages (set `IIQ_TICKET_FILTER_MAX_PAGES`, default 5, range 1-50; results past the cap are flagged as truncated).
- `ticket_get` - Get detailed ticket information by ID
- `ticket_get_statuses` - Get all available ticket statuses
- `ticket_get_priorities` - Get all available ticket priorities

**Ticket Details**
- `ticket_get_assets` - Get assets linked to a ticket
- `ticket_get_sla` - Get SLA information for a ticket

**Status Management**
- `ticket_update_status` - Update ticket status (waiting/responded)
- `ticket_set_urgency` - Mark ticket as urgent/not urgent
- `ticket_set_sensitivity` - Mark ticket as sensitive/not sensitive
- `ticket_confirm_issue` - Confirm or unconfirm the issue

**Ticket Actions**
- `ticket_cancel` - Cancel a ticket
- `ticket_unassign` - Unassign from user/team/SLA
- `ticket_mark_duplicate` - Mark as duplicate of another ticket

**Wizard Operations**
- `ticket_get_wizards` - Get available ticket creation wizards
- `ticket_get_wizards_by_site` - Get wizards for a specific site

#### 💻 Asset Management (14 tools)
- `asset_search_advanced` - Search IT assets with filters (type, status, location, room, assigned user) and pagination
- `asset_find_by_tag` / `asset_search_by_tag` - Look up asset(s) by tag number
- `asset_find_by_serial` / `asset_search_by_serial` - Look up asset(s) by serial number
- `asset_get_history` - Get an asset's activity history
- `asset_get_user_devices` / `asset_get_by_room` / `asset_get_by_storage` / `asset_get_favorites` - Paged asset lists
- `asset_get_inventory_counts` - Total asset count, optionally grouped by type, status or location
- `asset_get_status_types` / `asset_get_funding_types` - Reference data
- `asset_get_spares` - Spare assets for a tag

#### 👥 User Management (11 tools)
- `user_search_advanced` / `user_quick_search` - Search for users (students/staff/parents)
- `user_get_details` - Get user details by ID
- `user_get_students` / `user_get_staff` - Filtered directory lookups
- `user_get_all_agents` / `user_search_agents` - List IT support agents
- `user_get_by_location` - Users whose home location is a site (students optional)
- `user_statistics_grades` / `user_statistics_locations` - Population statistics
- `user_get_current` - The API key's own user (the user id in the key's token, then GET /users/{id}; IncidentIQ has no /users/me)

#### 🏫 Location Management (11 tools)
- `location_get_all` - List district locations grouped by type (retired sites hidden unless `includeInactive`)
- `location_search_advanced` - Search for specific locations
- `location_get_details` / `location_get_room_details` / `location_find_by_code` - Look up a location or room
- `location_get_buildings` / `location_get_types` - Buildings and location types
- `location_get_all_rooms` / `location_get_building_rooms` / `location_find_special_rooms` - Room lookups
- `location_get_assets` - Assets at a location (use `user_get_by_location` for people, `ticket_search` with `locationIds` for tickets)

#### 👪 Team Management (4 tools)
- `team_get_all` / `team_search` - List or search IT support teams
- `team_get` / `team_get_members` - Team detail and member roster

#### 🔧 Parts & Repair (11 tools)
- `parts_get_all` / `parts_search` / `parts_find_by_number` - Inventory lookup
- `parts_get_details` / `parts_check_stock` / `parts_get_low_stock` - Stock tracking
- `parts_get_chromebook_parts` / `parts_get_ipad_parts` - Device parts
- `parts_get_suppliers` / `parts_get_supplier_details` - Suppliers
- `parts_get_orders` - Purchase orders, filterable by created date

#### 🧾 Purchase Orders (3 tools)
- `purchaseorder_get_all` / `purchaseorder_search` / `purchaseorder_get` - PO lookup, with budget, purchase count and approval state

#### 🐞 Issue Types (6 tools)
- `issues_get_types` / `issues_search_types` / `issues_get_type_details` - Issue type catalog
- `issues_get_site_issues` - Issues available at this site, with names and categories
- `issues_get_classroom_tech` / `issues_get_student_devices` - Common K-12 issue types

#### 🏷️ Custom Fields (12 tools)
- `customfield_get_all` / `customfield_search` / `customfield_find_by_name` - Field catalog
- `customfield_get_details` / `customfield_get_types` / `customfield_get_type_details` - Field definitions
- `customfield_get_asset_values` / `customfield_get_ticket_values` / `customfield_get_user_values` - Field values
- `customfield_get_required` / `customfield_get_options` / `customfield_get_student_fields` - Required fields, options and student fields

#### 📈 SLA Management (4 tools)
- `sla_list` - Get all configured SLAs
- `sla_get_metrics` - Get SLA performance metrics
- `sla_get_metric_types` - Get metric types (Response/Resolution/Custom)
- `sla_get_ticket_status` - Check SLA compliance for a ticket

#### 👁️ View Management (5 tools)
- `view_list_all` - Get all available views
- `view_list_user` - Get user-specific views
- `view_list_tickets` - Get ticket views
- `view_list_assets` - Get asset views
- `view_list_users` - Get user directory views

#### 🔔 Notifications & Emails (6 tools)
- `notification_get_ticket_emails` - Get emails for a ticket
- `notification_query` - Search notifications with filters
- `notification_get_unread` - Get unread notifications
- `notification_get_unarchived` - Get unarchived notifications
- `notification_mark_all_read` - Mark all as read
- `notification_mark_read` - Mark specific notification as read

The three notification lists (`notification_query`, `notification_get_unread`, `notification_get_unarchived`) are paged: pass `pageIndex` (0-based, default 0) and `pageSize` (default 20). The header shows IncidentIQ's total match count.

#### 📊 Analytics (6 tools)
- `analytics_asset_audit_coverage` - Asset counts by audit-policy coverage, with share of total
- `analytics_asset_audit_status` - Asset counts by audit status, with share of total
- `analytics_asset_verification_location` - Asset counts by verification location, largest first (paged)
- `analytics_asset_verification_type` - Asset counts by verification type (app, web, scan, mobile)
- `analytics_list_reports` - List the analytics report catalog with each report's key and ID
- `analytics_get_report` - Get a report's details and its elements (IncidentIQ's API returns report layout, not report values)

## Installation

### Prerequisites
- [Node.js](https://nodejs.org) >= 22 (LTS). `.nvmrc` gives the recommended version for local work; the [CI](.github/workflows/ci.yml) and [release](.github/workflows/release.yml) workflows set the versions they test and release on.
- IncidentIQ API credentials from your district

> **Note:** This server runs on Node.js and is launched by MCP clients via `node` (or `npx`),
> matching the standard MCP-server convention. The development toolchain uses npm + Vitest.

### Install (published package)

Released versions are published to **GitHub Packages** as `@iiq-community/mcp-incidentiq` and the package tarball is attached to each **GitHub Release**. Two install paths:

**A — GitHub Packages registry (requires a token).** GitHub Packages requires authentication even for *public* packages, so create an `.npmrc` with a GitHub token that has the `read:packages` scope:

```ini
# .npmrc
@iiq-community:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npm install @iiq-community/mcp-incidentiq
```

**B — GitHub Release tarball (token-free).** Download `iiq-community-mcp-incidentiq-<version>.tgz` from the [latest release](https://github.com/IIQ-Community/mcp-incidentiq/releases/latest), then install it directly — no registry auth needed:

```bash
npm install ./iiq-community-mcp-incidentiq-<version>.tgz
```

Both expose the `mcp-incidentiq` binary; point your MCP client at it (e.g. `npx @iiq-community/mcp-incidentiq` once the `.npmrc` is set, or `node .../dist/index.js`). See the integration examples below. To work on the server itself, use the from-source setup:

### Quick Start (from source)

1. Clone the repository:
```bash
git clone https://github.com/IIQ-Community/mcp-incidentiq.git
cd mcp-incidentiq
```

2. Install dependencies (exactly as pinned in `package-lock.json`):
```bash
npm ci
```

3. Configure your environment:
```bash
cp .env.example .env
```

Edit `.env` with your district's IncidentIQ credentials:
```env
# Your district's IncidentIQ URL (https, ending in /api/v1.0)
IIQ_API_BASE_URL=https://your-district.incidentiq.com/api/v1.0

# API key from IncidentIQ Administration > Developer Tools
IIQ_API_KEY=your-api-key-here
```

All settings. The server checks them at startup and exits with one `Error:` line naming the setting
if a value is missing or breaks its rule; values are never printed.

| Variable | Default | Rule |
|----------|---------|------|
| `IIQ_API_BASE_URL` | required | `https` URL ending in `/api/v1.0`, with no credentials, query or fragment (`http` only for `localhost`/`127.0.0.1`) |
| `IIQ_API_KEY` | required | Your IncidentIQ API key; must be a valid HTTP header value (no line breaks) |
| `IIQ_API_TIMEOUT` | `30000` | Request timeout in milliseconds, a whole number from 1000 to 120000 |
| `IIQ_TICKET_FILTER_MAX_PAGES` | `5` | Pages `ticket_search` scans when filtering by status, 1 to 50; results past the cap are flagged as truncated |
| `IIQ_SITE_ID` | unset | Sent as the `SiteId` header, for instances that host more than one site; when set, a non-blank, valid header value |
| `IIQ_PRODUCT_ID_TICKETS` | unset | Sent as the `ProductId` header on ticket requests; when set, a non-blank, valid header value |
| `DEBUG_API` | off | Any value except empty, `0` or `false` logs each request's method and redacted path to stderr |

## Configuration

### Obtaining API Credentials

1. Log into your district's IncidentIQ instance as an administrator
2. Navigate to **Administration** > **Developer Tools**
3. Generate or copy your API key (JWT token). The key carries the permissions of the IncidentIQ account that created it: the server can see and change only what that key's IncidentIQ account can.
4. Note your district's API base URL: `https://[district].incidentiq.com/api/v1.0` (https, ending in `/api/v1.0`)

### Integration with AI Assistants

#### Claude Code Integration

First build the server (`npm run build`), then register it with the Claude Code CLI:

```bash
claude mcp add incidentiq \
  -e IIQ_API_BASE_URL=https://your-district.incidentiq.com/api/v1.0 \
  -e IIQ_API_KEY=your-api-key-here \
  -- node /path/to/mcp-incidentiq/dist/index.js
```

Replace `/path/to/mcp-incidentiq` with the actual path to this project. Verify it was added with `claude mcp list`.

**Working in a clone:** the project `.mcp.json` registers `incidentiq` from source (`npx tsx src/index.ts`), and
Claude Code asks you to approve it the first time. Start Claude Code from the repository root, where your `.env`
lives. An entry you added earlier with `claude mcp add` is local-scoped and takes precedence over the project one, so
remove it with `claude mcp remove incidentiq -s local`.

#### Claude Desktop Integration

To use this MCP server with Claude Desktop, see our comprehensive [Claude Desktop Setup Guide](docs/CLAUDE_DESKTOP_SETUP.md).

Quick configuration example:

1. Open Claude Desktop settings
2. Navigate to Developer > MCP Settings
3. Add the following configuration:

```json
{
  "mcpServers": {
    "incidentiq": {
      "command": "node",
      "args": ["/path/to/mcp-incidentiq/dist/index.js"],
      "env": {
        "IIQ_API_BASE_URL": "https://your-district.incidentiq.com/api/v1.0",
        "IIQ_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

Replace `/path/to/mcp-incidentiq` with the actual path to this project.

## Usage

### Development Mode

```bash
npm run dev
```

This starts the server with hot-reload enabled for development.

### Production Mode

```bash
npm run build
npm run start
```

### Testing Connection

Once connected to Claude, you can test your connection:

```
Claude: "Test the IncidentIQ connection"
```

This will verify:
- API key validity
- Network connectivity to your district's instance
- Proper configuration

### Example Interactions

```
# Search and view tickets
Claude: "Search tickets mentioning 'projector'"
Claude: "Show me details for ticket 00000000-0000-0000-0000-000000000000"
Claude: "Get all ticket priorities and statuses"

# Update ticket status
Claude: "Mark ticket [id] as waiting on requestor"
Claude: "Set ticket [id] as urgent and sensitive"
Claude: "Confirm the issue in ticket [id]"

# Manage ticket assignments
Claude: "Cancel ticket [id]"
Claude: "Unassign ticket [id] from the current team"
Claude: "Mark ticket [id] as duplicate of [other-id]"

# Look up assets
Claude: "Find Chromebook with tag CHR-12345"
Claude: "Show assets linked to ticket [id]"

# Get user information
Claude: "Look up user Jane User"

# Check SLA status
Claude: "Show SLA information for ticket [id]"
```

## K-12 Education Focus

This MCP server is specifically designed for K-12 educational environments:

### Key Use Cases

- **1:1 Device Programs**: Manage student Chromebooks and iPads efficiently
- **Classroom Support**: Find and triage classroom technology tickets by status, team, agent or school
- **Asset Tracking**: Track device assignments to students and staff
- **Building Management**: Organize support by schools and classrooms
- **Summer Refresh**: Check device assignments, spares and inventory counts during collection and deployment
- **Ticket Email History**: Review the emails sent on a ticket

### FERPA & Privacy Compliance

This tool is designed with student privacy in mind:
- No student data is stored by the MCP server
- All API calls go directly to your district's IncidentIQ instance
- Follow your district's data governance policies
- API access is controlled by your IncidentIQ permissions

## Development

### Project Structure

```
mcp-incidentiq/
├── src/
│   ├── index.ts             # Main MCP server entry point
│   ├── router.ts            # Registers all tool modules; passes each one the server's API client
│   ├── api/
│   │   ├── client.ts        # IncidentIQ API client
│   │   ├── format.ts        # Shared text-rendering rules (omit fields IIQ didn't send)
│   │   ├── lookups.ts       # Name -> id lookups for id-only filters
│   │   ├── paging.ts        # $p/$s query paging and list-page formatting
│   │   ├── path.ts          # Safe URL path segments for user-supplied ids
│   │   ├── request-guard.ts # Refuses requests known to be wrong before they are sent
│   │   └── token.ts         # Reads the API key's own user id
│   ├── tools/               # MCP tool implementations (one module per domain)
│   │   ├── result.ts        # Shared ToolDefinition/ToolResult types and result helpers
│   │   ├── tickets.ts       # Ticket management tools
│   │   ├── ticket-search.ts # ticket_search facet filters
│   │   ├── assets.ts        # Asset management tools
│   │   ├── users.ts         # User management tools
│   │   ├── locations.ts     # Location management tools
│   │   ├── teams.ts         # Team management tools
│   │   ├── parts.ts         # Parts & repair tools
│   │   ├── purchaseorders.ts# Purchase order tools
│   │   ├── issues.ts        # Issue type tools
│   │   ├── customfields.ts  # Custom field tools
│   │   ├── slas.ts          # SLA tools
│   │   ├── views.ts         # View tools
│   │   ├── notifications.ts # Notification & email tools
│   │   └── analytics.ts     # Analytics tools
│   └── types/               # TypeScript type definitions
│       └── common.ts        # Shared type definitions
└── dist/                    # Compiled JavaScript output
```

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Run production server
- `npm run inspect` - Open the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) web UI on the server (from source with `tsx`). In WSL2, set `MCP_INSPECTOR_SECRET_STORE=memory` first: with no OS keychain the Inspector otherwise saves secrets unencrypted to a file
- `npm run type-check` - Type check `src` and the tests without building
- `npm run lint` - Lint `src` and `tests` with oxlint, including type-aware rules
- `npm run format` / `npm run format:check` - Format, or check the formatting of, the TypeScript with Prettier
- `npm run clean` - Clean build directory
- `npm run test` / `npm run test:unit` - Run the unit test suite
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run unit tests with a coverage report

## API Integration

### Supported IncidentIQ Modules

This MCP server integrates with IncidentIQ's core modules:

- ✅ **IT Help Desk** - Ticket search, details, status, urgency, sensitivity and assignment changes (tickets are not created or closed)
- ✅ **Asset Management** - Device tracking and inventory
- ✅ **User Directory** - Student, staff, and parent lookup
- ✅ **Locations** - Building and room management
- ✅ **Teams** - IT support teams and member rosters
- ✅ **Parts Inventory** - Repair parts tracking and supplier management
- ✅ **Purchase Orders** - PO lookup with budget, purchase count, and approval state
- ✅ **Issue Types** - Issue/category catalog and K-12 issue templates
- ✅ **Custom Fields** - District-specific data across all entities
- ✅ **SLAs / Views / Notifications** - Compliance metrics, saved views, and email/notification access
- ✅ **Analytics** - Asset-verification breakdowns and report catalog

### API Usage & Rate Limits

- Every request has a timeout (`IIQ_API_TIMEOUT`, default 30 s).
- List tools are paged, and status-filtered ticket searches stop after `IIQ_TICKET_FILTER_MAX_PAGES` pages.
- API errors come back as readable `Error: ...` text instead of crashing the session; details go to stderr.
- There is no automatic retry or backoff, so large or repeated queries count against your district's API limits.

## Contributing

We welcome contributions from the K-12 IT community! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

**Governance:** `main` is protected — contributions land via pull requests with all CI checks passing, conversation resolution, and merge commits only. While the project has a single maintainer, no approval is required; 1 approval + Code Owner review switch on when a second maintainer joins. See [Repository Governance](CONTRIBUTING.md#repository-governance) for the full workflow and security settings.

### How to Contribute

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/amazing-feature`)
3. Commit using [Conventional Commits](https://www.conventionalcommits.org/) — e.g. `git commit -m 'feat: add amazing feature'`. pre-commit hooks scan staged changes for secrets (gitleaks), lint and format-check them, and a commitlint `commit-msg` hook rejects non-conforming messages; see [CONTRIBUTING.md](CONTRIBUTING.md#enforcement).
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

### Contribution Ideas

- Additional tool implementations
- Integration with more IncidentIQ modules
- Improved error handling
- Documentation improvements
- Bug fixes and optimizations

## Troubleshooting

### Common Issues

**Connection Failed**
- Verify your API key is correct
- Check the base URL format (should end with `/api/v1.0`)
- Ensure your IncidentIQ instance is accessible
- Verify API access is enabled for your account

**Tool Not Found**
- Run `npm run build` to compile the TypeScript code
- Restart Claude Desktop after configuration changes
- Check the MCP server logs for errors

**Permission Errors**
- A 401 or 403 means the key is invalid or that account lacks the permission
- Ensure the key's IncidentIQ account has the permissions you need
- Some operations may require admin privileges
- Check with your IncidentIQ administrator

**Server exits at startup**
- The server prints one `Error:` line naming the setting that is missing or invalid, then exits 1
- Check that value against the settings table under [Quick Start](#quick-start-from-source)
- `IIQ_API_BASE_URL` has no default: it must point at your own district's `/api/v1.0` URL

**Invalid arguments**
- `Error: Invalid arguments for <tool>: ...` means a call did not match the tool's input schema, so
  nothing was sent to IncidentIQ
- IDs must be GUIDs (for example `0f8fad5b-d9cb-469f-a165-70867728950e`); find them with the list and
  search tools
- Booleans and numbers must be JSON booleans and numbers, not strings such as `"false"` or `"20"`
- Page sizes must be at least 1 (`ticket_search` allows up to 100, `asset_search_advanced` and
  `user_search_advanced` up to 1000), and page indexes start at 0

## Support

- **Issues**: [GitHub Issues](https://github.com/IIQ-Community/mcp-incidentiq/issues)
- **Discussions**: [GitHub Discussions](https://github.com/IIQ-Community/mcp-incidentiq/discussions)
- **Security**: See [SECURITY.md](SECURITY.md) for reporting vulnerabilities
- **IncidentIQ Support**: Contact your district's IncidentIQ administrator

## Versioning & Releases

This project follows [Semantic Versioning](https://semver.org/) and uses
[semantic-release](https://semantic-release.gitbook.io/) for fully automated releases. Every push to
`main` analyzes the [Conventional Commit](https://www.conventionalcommits.org/) history, computes the
next version, publishes the package to [GitHub Packages](https://github.com/orgs/IIQ-Community/packages)
and a GitHub Release (with the `npm pack` tarball attached for token-free install), and updates
`CHANGELOG.md` / `CITATION.cff` / `package.json` — no manual version bumps. The project is in the **0.x** line, so a
breaking change yields a minor bump (not `1.0.0`). See [CONTRIBUTING.md](CONTRIBUTING.md#automated-releases)
for details and [CHANGELOG.md](CHANGELOG.md) for version history.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This is a community project and is not officially affiliated with or endorsed by IncidentIQ. IncidentIQ is a registered trademark of IncidentIQ, Inc.

## Acknowledgments

- The IIQ Community for collaboration and support
- K-12 IT professionals who contribute to this project
- IncidentIQ for providing comprehensive API documentation
- Anthropic for the Model Context Protocol SDK