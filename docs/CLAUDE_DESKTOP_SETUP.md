# Claude Desktop Integration Guide for IncidentIQ MCP Server

This guide walks you through setting up the IncidentIQ MCP server with Claude Desktop, enabling AI-powered management of your K-12 district's IT tickets, assets, and support operations.

## Prerequisites

- **Claude Desktop** installed on your system
- **Node.js** version 22 (LTS) or higher
- **IncidentIQ API credentials** from your district administrator
- Administrator access to modify Claude Desktop configuration

## Step 1: Install the MCP Server

### Option A: Install from GitHub (Recommended)

```bash
# Clone the repository
git clone https://github.com/IIQ-Community/mcp-incidentiq.git
cd mcp-incidentiq

# Install dependencies
npm install

# Build the project
npm run build
```

### Option B: Install the published package

Released versions are published to **GitHub Packages** as `@iiq-community/mcp-incidentiq` (the tarball is also attached to each GitHub Release). GitHub Packages requires a token even for public installs — create an `.npmrc` with a `read:packages` token:

```ini
# .npmrc
@iiq-community:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npm install -g @iiq-community/mcp-incidentiq
```

Token-free alternative: download `iiq-community-mcp-incidentiq-<version>.tgz` from the [latest release](https://github.com/IIQ-Community/mcp-incidentiq/releases/latest) and `npm install -g ./iiq-community-mcp-incidentiq-<version>.tgz`.

## Step 2: Configure Your API Credentials

**For Claude Desktop (either install option), put every setting in the `env` object of the Claude Desktop configuration in Step 3.** Claude Desktop starts the server from a working directory you don't choose, so it never reads a project `.env` file.

A `.env` file is read only when you start the server yourself, in a terminal, from the project directory (for example `npm run dev` or `npm start` in a clone):

```bash
cp .env.example .env
```

```env
# Your district's IncidentIQ URL (https, ending in /api/v1.0)
IIQ_API_BASE_URL=https://your-district.incidentiq.com/api/v1.0

# Your API key from IncidentIQ Administration > Developer Tools
IIQ_API_KEY=your-jwt-token-here

# Optional settings
IIQ_API_TIMEOUT=30000
DEBUG_API=false
```

The README's settings table lists every setting and its rule.

## Step 3: Configure Claude Desktop

Pick the configuration that matches how you installed the server in Step 1.

### Published-package configuration (Option B install)

If you installed globally with `npm install -g @iiq-community/mcp-incidentiq` (after setting up the `.npmrc` from Step 1, Option B), the `mcp-incidentiq` binary is on your `PATH` — launch it directly, no source path required:

```json
{
  "mcpServers": {
    "incidentiq": {
      "command": "mcp-incidentiq",
      "env": {
        "IIQ_API_BASE_URL": "https://your-district.incidentiq.com/api/v1.0",
        "IIQ_API_KEY": "your-jwt-token-here",
        "IIQ_API_TIMEOUT": "30000"
      }
    }
  }
}
```

`IIQ_API_TIMEOUT` is optional; add any other optional setting to the same `env` object, under every configuration below.

> Prefer not to install globally? Use `"command": "npx"` with `"args": ["@iiq-community/mcp-incidentiq"]` (requires the same `.npmrc`). If you installed the **release tarball** globally (`npm install -g ./iiq-community-mcp-incidentiq-<version>.tgz`), the `mcp-incidentiq` binary is likewise on `PATH`, so this same config applies.

### From-source configuration (Option A install)

If you built from a clone (Step 1, Option A), point `node` at the built entry file using the absolute path for your platform:

### Windows Configuration

1. Open Claude Desktop settings
2. Navigate to the MCP servers configuration
3. Add the following configuration:

```json
{
  "mcpServers": {
    "incidentiq": {
      "command": "node",
      "args": ["C:\\path\\to\\mcp-incidentiq\\dist\\index.js"],
      "env": {
        "IIQ_API_BASE_URL": "https://your-district.incidentiq.com/api/v1.0",
        "IIQ_API_KEY": "your-jwt-token-here"
      }
    }
  }
}
```

### macOS Configuration

1. Open Claude Desktop preferences
2. Go to Developer > MCP Settings
3. Add the configuration:

```json
{
  "mcpServers": {
    "incidentiq": {
      "command": "node",
      "args": ["/Users/yourname/mcp-incidentiq/dist/index.js"],
      "env": {
        "IIQ_API_BASE_URL": "https://your-district.incidentiq.com/api/v1.0",
        "IIQ_API_KEY": "your-jwt-token-here"
      }
    }
  }
}
```

### Linux Configuration

```json
{
  "mcpServers": {
    "incidentiq": {
      "command": "node",
      "args": ["/home/yourname/mcp-incidentiq/dist/index.js"],
      "env": {
        "IIQ_API_BASE_URL": "https://your-district.incidentiq.com/api/v1.0",
        "IIQ_API_KEY": "your-jwt-token-here"
      }
    }
  }
}
```

## Step 4: Verify the Connection

1. Restart Claude Desktop after saving the configuration
2. Open a new conversation with Claude
3. Ask Claude to test the IncidentIQ connection:

```
Can you check if the IncidentIQ MCP server is connected?
```

Claude should respond with available tools and confirm the connection to your district's IncidentIQ instance.

## Step 5: Using the MCP Server

Once connected, ask Claude in plain language. The server reads tickets, assets, users, locations, teams, parts, purchase orders, custom fields, SLAs, views, notifications and analytics. It changes IncidentIQ data only through a small set of ticket actions (status, urgency, sensitivity, confirm, cancel, unassign, mark as duplicate) and marking notifications read. Claude Desktop asks before running a tool that changes data.

### Example Prompts

#### Tickets
```
"Show me the open IT tickets assigned to the Help Desk team"
"Find the ticket about the broken projector in room 204 and show its details"
"Set that ticket's urgency to high"
```

#### Assets
```
"Look up the asset with tag CHR-2024-001"
"Find the device with serial number 5CD1234XYZ"
"How many assets do we have, grouped by status?"
```

#### Users
```
"List the IT support agents"
"Find the user Jane User"
"Which devices are assigned to Jane User?"
```

#### Locations
```
"List all district buildings"
"Show me the rooms at the high school"
```

## Available MCP Tools

The full list of tools, with what each one does, is in the README's [Available MCP Tools](https://github.com/IIQ-Community/mcp-incidentiq#available-mcp-tools).

## Troubleshooting

### Connection Issues

If Claude cannot connect to IncidentIQ:

1. **Verify API credentials** in the `env` object of your Claude Desktop configuration (or in `.env`, if you start the server yourself in a terminal)
2. **Check the API URL** format: `https://district.incidentiq.com/api/v1.0`
3. **Ensure the API key** belongs to an IncidentIQ account with access to the data you want
4. **Test the connection:** ask Claude to run the `test_connection` tool. It reports whether the server reached IncidentIQ and whether the key was accepted.

### Permission Errors

If you receive 401 or 403 errors:

1. Verify your API key is valid and not expired
2. Check with your IncidentIQ administrator that the key's account has the permissions you need
3. Remember that the server can see and change only what that key's IncidentIQ account can

### Empty Results

If searches return no results:

1. Verify data exists in your IncidentIQ instance
2. Check if your API user has visibility to the data
3. Try broader search criteria
4. Ensure proper filtering permissions are set

## Security Best Practices

1. **Never share your API key** - Keep it secure and private
2. **Use a key whose account has the least access** the work needs
3. **Rotate keys regularly** according to your district's security policy
4. **Monitor API usage** through IncidentIQ's admin panel
5. **Store credentials securely** - Never commit them to version control

## Getting Your API Key

To obtain an API key from IncidentIQ:

1. Log into your district's IncidentIQ instance as an administrator
2. Navigate to **Administration** > **Developer Tools**
3. Generate or copy an API key (a JWT token). The key carries the permissions of the IncidentIQ account that created it.
4. Copy the JWT token and store it securely
5. Note your district's API base URL: `https://[district].incidentiq.com/api/v1.0` (https, ending in `/api/v1.0`)

## Support and Resources

- **GitHub Repository**: [IIQ-Community/mcp-incidentiq](https://github.com/IIQ-Community/mcp-incidentiq)
- **Issues and Bugs**: [GitHub Issues](https://github.com/IIQ-Community/mcp-incidentiq/issues)
- **IncidentIQ Documentation**: Available in your IncidentIQ admin panel
- **MCP Documentation**: [Model Context Protocol](https://github.com/modelcontextprotocol)

## Contributing

This is a community project for K-12 districts. Contributions are welcome! Please see our [Contributing Guide](https://github.com/IIQ-Community/mcp-incidentiq/blob/main/CONTRIBUTING.md) for details.

## License

MIT License - See [LICENSE](https://github.com/IIQ-Community/mcp-incidentiq/blob/main/LICENSE) for details.
