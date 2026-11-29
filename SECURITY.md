# Security Policy

MCP IncidentIQ connects AI assistants to a school district's IncidentIQ instance, which holds student and staff data. We take vulnerabilities seriously and ask you to report them privately.

## Supported Versions

The project is pre-1.0. Only the **latest 0.x release** receives security fixes; upgrade to it before reporting.

| Version              | Supported |
| -------------------- | --------- |
| Latest 0.x release   | Yes       |
| Older releases       | No        |

## Reporting a Vulnerability

**Do not open a public issue, discussion or pull request for a vulnerability.**

Report it through GitHub's private vulnerability reporting: open this repository's **Security** tab and choose **Report a vulnerability** (or go to `https://github.com/IIQ-Community/mcp-incidentiq/security/advisories/new`). Only the maintainers can see the report.

Please include:

- What the vulnerability is and what it lets an attacker do
- Steps to reproduce it, with the affected version
- Any suggested fix (optional)

Never include real student or staff data, API keys or tenant URLs. Use made-up values.

### What to expect

- We aim to acknowledge a report within a week. This is a volunteer project, so we cannot promise faster.
- We will tell you whether we accept the report, and keep you informed while we fix it.
- We publish a GitHub Security Advisory with the fix, and credit you if you want.

## Security Practices for Districts

### API keys

- Never commit an API key. Keep it in the environment (`IIQ_API_KEY`) or a `.env` file that git ignores.
- Use a key tied to a service account with the least access the work needs, and rotate it per district policy.
- An IncidentIQ API key can read student and staff records. Treat it like a password.

### Dependencies

```bash
# Check installed dependencies for known vulnerabilities
npm audit

# Only the dependencies the published package installs
npm audit --omit=dev

# List dependencies with newer versions
npm outdated

# Apply compatible fixes
npm audit fix
```

### What the server does to protect data

- Logs go to stderr and record only the method, status and a redacted path, never values, bodies or headers.
- Every tool argument is validated against its schema before a request is made, and IDs in URL paths are encoded.
- Tools that change IncidentIQ data are marked as write tools, so an MCP client can ask before running them.

### Compliance

Follow your district's data governance policies, FERPA, COPPA and your state's student privacy laws when you deploy this server.

## Release Integrity

Each GitHub Release has the npm tarball, a CycloneDX SBOM and GitHub build-provenance and SBOM attestations. To check a downloaded tarball:

```bash
gh attestation verify iiq-community-mcp-incidentiq-<version>.tgz --repo IIQ-Community/mcp-incidentiq
```
