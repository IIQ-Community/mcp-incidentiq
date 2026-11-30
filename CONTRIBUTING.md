# Contributing to MCP IncidentIQ

Thank you for your interest in contributing to MCP IncidentIQ! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [How to Contribute](#how-to-contribute)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Documentation](#documentation)

## Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md) (the Contributor Covenant 2.0) to ensure a welcoming environment for all contributors.

The IIQ Community exists to help K-12 school districts that use IncidentIQ. Educators, IT staff and developers from many districts share tools and knowledge here, so in this project we also expect contributors to:

- Never post student or staff data (names, IDs, emails, ticket contents) in issues, pull requests, logs or test fixtures. Use made-up values; FERPA and COPPA apply.
- Report security problems privately (see [SECURITY.md](SECURITY.md)), never in a public issue.
- Not use project spaces to promote commercial products without community consent.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/mcp-incidentiq.git`
3. Add upstream remote: `git remote add upstream https://github.com/IIQ-Community/mcp-incidentiq.git`
4. Create a feature branch: `git checkout -b feature/your-feature-name`

## Development Setup

### Prerequisites

- [Node.js](https://nodejs.org) >= 22 (LTS)
- IncidentIQ API access for testing

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your IncidentIQ API credentials

# Run development server
npm run dev
```

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Run the built server (`dist/index.js`)
- `npm run inspect` - Open the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) web UI on the server (from source with `tsx`). In WSL2, set `MCP_INSPECTOR_SECRET_STORE=memory` first: with no OS keychain the Inspector otherwise saves secrets unencrypted to a file
- `npm run clean` - Clean build directory
- `npm run type-check` - Type check `src` and the tests without building
- `npm run lint` - Lint `src` and `tests` with oxlint, including type-aware rules
- `npm run format` / `npm run format:check` - Format, or check the formatting of, the TypeScript with Prettier
- `npm run test` - Run the test suite once
- `npm run test:watch` - Re-run tests as files change
- `npm run test:coverage` - Run the tests with the coverage gates in `vitest.config.mts`
- `npm run test:unit` - Same as `npm run test`
- `npm run prepublishOnly` - runs automatically before `npm publish` (builds `dist`); you don't run it yourself

## How to Contribute

### Reporting Bugs

1. Check existing issues to avoid duplicates
2. Use the bug report template
3. Include:
   - Clear description of the bug
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Node version, etc.)
   - Relevant logs or screenshots

### Suggesting Features

1. Check existing issues and discussions
2. Use the feature request template
3. Explain:
   - The problem your feature solves
   - Your proposed solution
   - Alternative solutions considered
   - Any potential drawbacks

### Submitting Code

1. **Small Changes**: Fix typos, improve documentation, minor bug fixes
2. **Large Changes**: New features, significant refactoring
   - Open an issue first to discuss
   - Get feedback before investing significant time

## Pull Request Process

1. **Before Submitting**:
   - Ensure your code follows our coding standards
   - Add/update tests as needed
   - Update documentation
   - Run `npm run type-check` to ensure no TypeScript errors
   - Test your changes locally

2. **PR Guidelines**:
   - Use a clear, descriptive title
   - Reference related issues (e.g., "Fixes #123")
   - Provide a detailed description of changes
   - Include screenshots for UI changes
   - Keep PRs focused - one feature/fix per PR

3. **Review Process**:
   - Maintainers will review your PR
   - Address requested changes promptly
   - Be open to feedback and suggestions
   - Once approved, a maintainer will merge

## Coding Standards

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Avoid `any` types - use proper typing
- Use interfaces for object shapes
- Export types from a central location

### Code Style

- Follow existing code patterns
- Use meaningful variable and function names
- Keep functions small and focused
- Add comments for complex logic
- Use async/await over promises

### File Organization

```
src/
├── api/         # API client code
├── tools/       # MCP tool implementations
├── types/       # TypeScript type definitions
├── utils/       # Utility functions
└── index.ts     # Main entry point
```

### Commit Messages

Follow conventional commits format:

```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions or changes
- `chore`: Build process or auxiliary tool changes

Example:
```
feat(tickets): add ability to filter tickets by status

Implemented filtering functionality for ticket queries
using the status parameter in the IncidentIQ API.

Closes #45
```

#### Enforcement

Commit checks run through the [pre-commit](https://pre-commit.com/) framework (not husky), with four hooks:

- **gitleaks** scans the staged changes for secrets.
- **oxlint** lints staged TypeScript, with type-aware rules.
- **prettier --check** rejects unformatted TypeScript.
- **commitlint** (`commit-msg`) enforces [Conventional Commits](https://commitlint.js.org/).

Set them up once per clone (WSL2, Linux or macOS):

```bash
uv tool install pre-commit   # or your distro's pre-commit package
npm ci                       # the lint hooks run from node_modules/.bin
pre-commit install           # installs the pre-commit and commit-msg hooks
```

CI runs the same secret scan (over every commit in the PR), lint and format checks, so a skipped
hook still fails the PR.

A commit whose message is not a valid Conventional Commit is rejected locally. Because `main` is
**merge-commit-only**, every commit lands on `main`, so every commit must conform.

## Automated Releases

Releases are fully automated with [semantic-release](https://semantic-release.gitbook.io/). On every
push to `main`, CI computes the next version from the Conventional Commit history, publishes a GitHub
Release with generated notes, and commits the updated `CHANGELOG.md`, `CITATION.cff`, and
`package.json` version. You never bump versions or edit the changelog by hand.

- **0.x line:** the project is pre-1.0, so a `BREAKING CHANGE` (or `!`) commit produces a **minor**
  bump (e.g. `0.2.0 → 0.3.0`), **not** `1.0.0`. The jump to 1.0 is a deliberate future decision.
- **Node:** the server supports Node.js 22 and later (`engines.node >= 22`). The `ci` job runs on Node 24
  and the `node22` job builds and tests on Node 22 ([ci.yml](.github/workflows/ci.yml)). The release job
  runs on Node 26 ([release.yml](.github/workflows/release.yml)), because semantic-release 26 requires it;
  that is the release tooling's version, not the server's.
- **Package publishing:** each release publishes `@iiq-community/mcp-incidentiq` to **GitHub Packages**
  (`npm.pkg.github.com`) via `@semantic-release/npm`, and attaches the `npm pack` tarball to the GitHub
  Release as a token-free install. npmjs.com is intentionally NOT used. See README → Install for the two
  consumer install paths (registry with a `read:packages` token, or the Release tarball).
- **Signed and attested:** the `chore(release)` commit-back is signed with a release-only GPG key, so it is
  Verified on `main` (which requires signed commits). Each Release also carries a CycloneDX SBOM
  (`sbom.cdx.json`, production dependencies) and GitHub build-provenance and SBOM attestations for the
  tarball. Check a download with
  `gh attestation verify iiq-community-mcp-incidentiq-<version>.tgz --repo IIQ-Community/mcp-incidentiq`.

## Repository Governance

`main` is protected by a GitHub ruleset. The contributor workflow is:

- **Pull requests only** — no direct pushes to `main` (repository admins bypass for maintenance; everyone
  else opens a PR). Releases also bypass: the release workflow authenticates with a maintainer's
  fine-grained PAT, `RELEASE_TOKEN`, so semantic-release's `chore(release)` commit-back is allowed — the
  default `GITHUB_TOKEN` cannot bypass a repo ruleset. See [Release signing key and token](#release-signing-key-and-token).
- **Review policy is a `SOLO_MODE` ratchet** — while the project has a single maintainer, the governance
  script sets required approvals to **0** (a solo maintainer cannot approve their own PR, so requiring one
  would force an admin bypass on every self-authored PR). PRs and strict CI still gate every merge. When a
  second maintainer joins, set `SOLO_MODE=false` in [`scripts/setup-github-governance.sh`](scripts/setup-github-governance.sh)
  and re-run it to require **1 approval + Code Owner review** (stale approvals dismissed on new commits).
- **All CI checks must pass** and the branch must be up to date — the `ci` and `node22` jobs are the required
  status checks (strict mode). Never rename either job: the ruleset matches them by name.
- **Signed commits required** — every commit on `main` must carry a verified signature. Sign yours with GPG or
  SSH ([GitHub's guide](https://docs.github.com/authentication/managing-commit-signature-verification)).
- **Conversation resolution required** before merging.
- **Merge commits only** — squash and rebase merging are disabled; the head branch is auto-deleted on merge.
- **Protected tags** — `v*` release tags can only be created/deleted by admins or CI.
- **Dependabot updates** — minor and patch bumps are grouped (dev / prod / actions) and auto-merged once CI
  passes via [`.github/workflows/dependabot-auto-merge.yml`](.github/workflows/dependabot-auto-merge.yml);
  major bumps open individual PRs for manual review.

**Security:** the repo runs Dependabot alerts + updates, secret scanning + push protection (plus generic
patterns and validity checks where GitHub offers them), CodeQL default code scanning, and private
vulnerability reporting; the default workflow token is read-only.

**Workflows:** every action is pinned to a full commit SHA with a version comment, and the repository requires
it (`sha_pinning_required`), so an unpinned action fails to start. Dependabot bumps the SHA and the comment
together. Only GitHub-owned and verified-creator actions plus `codecov/*` and `dependabot/*` may run. Checkouts
keep no token in `.git/config`, and each workflow asks for its write scopes at job level.

The `ci` job runs [zizmor](https://docs.zizmor.sh/) on every workflow and `dependabot.yml`. It installs zizmor
from the hash-locked `.github/requirements/zizmor.txt`, runs it with `--no-config` so a config file in the
branch cannot switch audits off, and refuses inline `zizmor: ignore` comments. Fix a finding; do not suppress
it. **Residual risk:** the gate runs from the branch being checked, so a pull request can also delete the step.
While `SOLO_MODE` needs no approvals, only the maintainer reading every `.github/` change stops that; a second
maintainer with Code Owner review closes the gap. The docs build installs Zensical the same way, from
`.github/requirements/docs.txt`. To bump either tool, edit its `.in` file and run the command at its top.

**Order of changes:** the governance script enforces settings live, so run it **after** merging the workflow
changes it depends on. For example, `sha_pinning_required` would stop any workflow on `main` that still used a
tag ref. If a pinned action ever starts calling an unpinned one, `SHA_PINNING=false bash
scripts/setup-github-governance.sh` turns the requirement off; the script then exits with a FAIL on purpose,
because that is a rollback, not the target state.

**Naming note:** GitHub usernames and email addresses are exempt from the project's neutral-naming rule, so
district staff can be code owners and contribute under their own accounts.

These settings are applied as config-as-code by
[`scripts/setup-github-governance.sh`](scripts/setup-github-governance.sh) (idempotent; safe to re-run).

### Release signing key and token

The release job runs in the `release` environment, which the governance script limits to `main`, so no other
branch's workflow can read its secrets. A maintainer with admin rights sets it up once, in PowerShell 7
(`pwsh`) with Gpg4win and an authenticated `gh`. Only names are ever printed; never echo the values.

1. **Create the environment and limit it to `main` before any secret goes in.** Until the branch policy
   exists, a workflow on any branch could read the environment's secrets. The governance script sets the
   same policy again and reads it back, so running it first works too:

   ```powershell
   $Repo = 'IIQ-Community/mcp-incidentiq'
   '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' |
       gh api -X PUT "repos/$Repo/environments/release" --input - | Out-Null
   $Policies = "repos/$Repo/environments/release/deployment-branch-policies"
   if (-not (gh api $Policies --jq '.branch_policies[] | select(.type == "branch" and .name == "main") | .id')) {
       gh api -X POST $Policies -f name=main -f type=branch | Out-Null
   }
   $Allowed = gh api $Policies --jq '[.branch_policies[] | "\(.type):\(.name)"] | join(",")'
   if ($Allowed -ne 'branch:main') { throw "The release environment allows '$Allowed'; it must allow only main" }
   ```

2. **Create a release-only signing key** for your GitHub noreply email (Settings → Emails shows it). It has no
   passphrase, because CI cannot type one, and it signs nothing but releases, so a leak is revoked on its own.
   A parameter file sets the name and email as separate fields, so no `<` or `>` passes through the shell (on
   Windows a `cmd` shim can treat them as redirection and drop them, and the release job then rejects the key).
   The fingerprint is read from the `sec` line only, because your personal key may share the email and its
   subkeys print `fpr` lines of their own:

   ```powershell
   $Email = '<id>+<username>@users.noreply.github.com'
   @"
   %no-protection
   Key-Type: eddsa
   Key-Curve: ed25519
   Key-Usage: sign
   Name-Real: mcp-incidentiq release
   Name-Email: $Email
   Expire-Date: 2y
   %commit
   "@ | gpg --batch --gen-key
   $Lines = @(gpg --batch --with-colons --list-secret-keys 'mcp-incidentiq release')
   $Fpr = @(for ($i = 0; $i -lt $Lines.Count - 1; $i++) {
       if ($Lines[$i] -like 'sec:*' -and $Lines[$i + 1] -like 'fpr:*') { ($Lines[$i + 1] -split ':')[9] }
   })
   if ($Fpr.Count -ne 1) { throw "Expected one 'mcp-incidentiq release' key, found $($Fpr.Count)" }
   $Fpr = $Fpr[0]
   $Uids = @(gpg --batch --with-colons --list-keys $Fpr | Where-Object { $_ -like 'uid:*' } |
       ForEach-Object { ($_ -split ':')[9] })
   if ($Uids -notcontains "mcp-incidentiq release <$Email>") { throw "The key's UID lacks <$Email>" }
   ```

3. **Upload the public key** to your GitHub account, so the release commits show as Verified:

   ```powershell
   gh auth refresh -h github.com -s admin:gpg_key
   gpg --armor --export $Fpr | gh gpg-key add - --title 'mcp-incidentiq release'
   ```

4. **Store the key and its details in the environment:**

   ```powershell
   gpg --batch --armor --export-secret-keys $Fpr | gh secret set RELEASE_GPG_KEY --env release --repo $Repo
   gh variable set RELEASE_GPG_FINGERPRINT --env release --repo $Repo --body $Fpr
   gh variable set RELEASE_COMMITTER_EMAIL --env release --repo $Repo --body $Email
   ```

   Then delete your local copy of the secret key (`gpg --batch --yes --delete-secret-keys "$Fpr"`); to rotate,
   make a new key and repeat steps 2–4, and remove the old public key from your account. The key expires two
   years after you create it; rotate it before then, or the release job stops at "Import release signing key".

5. **Create the release token:** a fine-grained personal access token at
   <https://github.com/settings/personal-access-tokens/new> with resource owner `IIQ-Community`, **only this
   repository**, permissions **Contents**, **Issues** and **Pull requests** read and write, and an expiry of
   one year or less. Store it with `gh secret set RELEASE_TOKEN --env release --repo $Repo` (it prompts for the
   value). Rotate it before it expires; an expired token fails the next release.

6. **Check the names** (no values are shown):

   ```powershell
   gh api "repos/$Repo/environments/release/secrets"   --jq '.secrets[].name'
   gh api "repos/$Repo/environments/release/variables" --jq '.variables[].name'
   ```

If any of these is missing, the release job stops before it publishes anything (`scripts/import-release-key.sh`
checks the key, its fingerprint and its email, and signs a test commit first).

### Release attestations

The attestation steps run after semantic-release has published, and they attest only the tarball that run
built. If they fail (a Sigstore outage, say), the job fails and that release stays without attestations:
`gh attestation verify` reports none for it. There is deliberately no way to attest it later, because a later
run did not build those bytes and its provenance would say it had. Fix the cause and say so in that release's
notes; the next release is attested as usual.

A manual run (`gh workflow run release.yml --ref main`) releases only what the commits since the last tag call
for, so with nothing releasable it checks the signing key, the token and the plugins without publishing.

## Testing

Write or update tests with every change, including edge cases and error conditions. The
[tests README](tests/README.md) explains the layout, the commands, how to write a tool test with MSW, the
golden output snapshots and the docs guard.

## Documentation

### Code Documentation

- Add JSDoc comments to functions and classes
- Document complex algorithms
- Include examples in comments when helpful

### README Updates

Update the README when:
- Adding new features
- Changing configuration options
- Modifying installation steps
- Adding new dependencies

### API Documentation

- Keep API documentation in sync with implementation
- Document all MCP tools clearly
- Include examples of tool usage

## Questions?

If you have questions, please:
1. Check existing documentation
2. Search closed issues
3. Ask in discussions
4. Create a new issue if needed

Thank you for contributing to MCP IncidentIQ!