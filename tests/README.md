# Tests

The suite runs on [Vitest](https://vitest.dev). Every request a test makes is answered by
[MSW](https://mswjs.io) (Mock Service Worker); no test talks to a real IncidentIQ instance.

## Layout

| Path | What it holds |
| --- | --- |
| `setup.ts` | Runs before every test file: sets a test base URL and key, and silences `console.error` unless `DEBUG_TESTS` is set |
| `tsconfig.json` | Type-checking settings for the tests (`npm run type-check` covers them) |
| `unit/api/` | The HTTP client: requests, request guards, paging, formatting and logging |
| `unit/tools/` | Each tool module's handlers, through MSW |
| `unit/scripts/` | The repository scripts the release uses |
| `unit/__snapshots__/` | Golden output snapshots (see below) |
| `unit/*.test.ts` | Whole-server checks: the router, settings, stdio, the tool module standard, MSW guards and the docs guard |
| `helpers/client.ts` | `testClient()` and `withClient(handler)` |
| `mocks/` | The shared MSW server (`server.ts`) and an MCP SDK stub |
| `fixtures/` | K-12 sample API responses used by the mocks |
| `e2e/` | An end-to-end MCP client test. It is outside the default run: `vitest.config.mts` includes only `tests/unit/**/*.test.ts` |

## Commands

- `npm test` - run the whole suite once
- `npm run test:watch` - re-run tests as files change
- `npm run test:coverage` - run with coverage; the gates are set in `vitest.config.mts`
- `npx vitest run <file>` - run one file, for example `npx vitest run tests/unit/tools/assets.test.ts`

## Writing a tool test

A tool handler takes its client as an argument; the router builds one and passes it in. A test does the
same: pass `testClient()` to the handler, or wrap the handler with `withClient(handler)` to call it as
`(name, args)`.

Answer the handler's requests with MSW: start `server` from `mocks/server.ts` with
`server.listen({ onUnhandledFrame: 'error' })`, and add per-test handlers with `server.use(...)`. The
`'error'` setting makes a request no handler answers fail the test instead of reaching the network;
`unit/msw-guard.test.ts` checks every test server uses it.

## Golden output

`unit/golden-output.test.ts` records every tool's text output and the requests it sends as snapshots in
`unit/__snapshots__/`. When you change a tool's output on purpose, update them with
`npx vitest run -u tests/unit/golden-output.test.ts` and review the snapshot diff in your pull request.

## Docs guard

`unit/docs-consistency.test.ts` fails when the documentation names something that does not exist: a tool,
an `npm run` script, a setting, a repository file or a `#heading` link. It also checks that README's
**Available MCP Tools** list matches the router exactly. A backticked snake_case term that is not a tool
name must be reworded, or added to `NOT_TOOLS` in that file with a comment saying what it is.
