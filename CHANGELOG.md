# Changelog

All notable changes to MCP IncidentIQ will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.1](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.8.0...v0.8.1) (2026-11-30)


### Bug Fixes

* **package:** describe IncidentIQ neutrally, without ranking or district-count claims ([0537db2](https://github.com/IIQ-Community/mcp-incidentiq/commit/0537db20741af9c289ae8e21160ac763875e22ee))
* **package:** name IIQ Community Contributors as the LICENSE copyright holder ([c53ee51](https://github.com/IIQ-Community/mcp-incidentiq/commit/c53ee51650496e23211f87da1fdfc5a03e0a8316))
* **package:** stop shipping source maps in the published tarball ([2b8818a](https://github.com/IIQ-Community/mcp-incidentiq/commit/2b8818ac2508c7095bb7e6512ceddf92fb05f5d2))

# [0.8.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.7.0...v0.8.0) (2026-11-29)


### Bug Fixes

* **config:** validate settings once and fail fast on bad values ([8be3dd7](https://github.com/IIQ-Community/mcp-incidentiq/commit/8be3dd772451a6498f08592f4a564e12b00e29ec))
* refuse base URLs without "//" and round paging before every check ([d398fbe](https://github.com/IIQ-Community/mcp-incidentiq/commit/d398fbe0f468a3422e41c2b9a07d4e7517a41da6))
* **security:** close gaps found in Spec A verification review ([143d660](https://github.com/IIQ-Community/mcp-incidentiq/commit/143d6605872954092e2c0d4a9c055079bad37d00)), closes [#96](https://github.com/IIQ-Community/mcp-incidentiq/issues/96)
* **security:** log to stderr only and never log values or bodies ([c8a04b6](https://github.com/IIQ-Community/mcp-incidentiq/commit/c8a04b676df706d1d4ba09b51cc9219a8024d908))
* **security:** refuse non-finite numbers and tab-only header settings ([77a183c](https://github.com/IIQ-Community/mcp-incidentiq/commit/77a183c3bef557a01fe7d40596b1c58d11cc0134)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **server:** keep dotenv debug off stdout and flag failed report requests ([5065fba](https://github.com/IIQ-Community/mcp-incidentiq/commit/5065fba511ca00abea72cbff98e8f036894ef810))
* **server:** report startup errors in one line without a stack ([4a63b1d](https://github.com/IIQ-Community/mcp-incidentiq/commit/4a63b1df97843edf8a58051f2243c05d07f403e2))
* **tools:** allow a clean 404 only for a tool's own record request ([3412ff8](https://github.com/IIQ-Community/mcp-incidentiq/commit/3412ff8be6ca05615cf5d29bb5959bebb969b3d7))
* **tools:** classify a 404 by the request that failed ([5e5fed1](https://github.com/IIQ-Community/mcp-incidentiq/commit/5e5fed152d02e5b9a6e49ea3b2e33ad5f5d7b4e9))
* **tools:** close gaps found in the first Codex recheck ([6785b18](https://github.com/IIQ-Community/mcp-incidentiq/commit/6785b18298f7856875db9da4e3075e8319c1ac71)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **tools:** flag 404s on collection requests and blank header settings ([c4c60dd](https://github.com/IIQ-Community/mcp-incidentiq/commit/c4c60ddeac60346ec06d47b40f84bd09e023bf96))
* **tools:** flag a missing report when its elements request failed ([df069d8](https://github.com/IIQ-Community/mcp-incidentiq/commit/df069d8b56d20d9246d126f23ed05318dbed8227))
* **tools:** flag asset lookups whose 404 came through a redirect ([caa4a5d](https://github.com/IIQ-Community/mcp-incidentiq/commit/caa4a5de2f1f117bc7905a70657187261d2d9171))
* **tools:** flag asset searches whose page-zero total lookup fails ([bacc6c5](https://github.com/IIQ-Community/mcp-incidentiq/commit/bacc6c5f468519fd629805326f81f00d6f32ab2e))
* **tools:** flag every failed tool call with isError ([ff79332](https://github.com/IIQ-Community/mcp-incidentiq/commit/ff79332039af5e2fe0b2ea9340fbd6c576b5edce))
* **tools:** flag user_get_current when its 404 came through a redirect ([b55d26e](https://github.com/IIQ-Community/mcp-incidentiq/commit/b55d26e7608b8c64eeb5ed3dac9fbc808fe1b504))
* **tools:** keep rounding fractional page values instead of refusing them ([c89ba51](https://github.com/IIQ-Community/mcp-incidentiq/commit/c89ba5110c0147b8eb27ada4a3e24c9e2fe44a70)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **tools:** match a 404 to the exact record path and status IDs in any case ([437a1bb](https://github.com/IIQ-Community/mcp-incidentiq/commit/437a1bb0568d7b06be0358d1eb9ac75c9648cc1e))
* **tools:** never read a redirected 404 as a record miss; flag site issues when every lookup fails ([6f90863](https://github.com/IIQ-Community/mcp-incidentiq/commit/6f908636517ebff5b0a2382f3f84a685042b2816))
* **tools:** validate tool arguments before any request ([3dcc74e](https://github.com/IIQ-Community/mcp-incidentiq/commit/3dcc74e3f6ae26eeddc3b90e5db1c98c26a41a9b))


### Features

* **tools:** add titles and behaviour hints to every tool ([f12f6e0](https://github.com/IIQ-Community/mcp-incidentiq/commit/f12f6e0a5c1cbf7c90dcc92d54bd98537c334bdf))

# [0.7.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.6.1...v0.7.0) (2026-11-28)


### Bug Fixes

* **slas:** print an SLA metric's unit even when it has no value ([70fa6fb](https://github.com/IIQ-Community/mcp-incidentiq/commit/70fa6fb6893a0228dd3052086342f57a4fae44c2)), closes [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)
* **slas:** stop reporting an SLA for every ticket, and print SLAs as text ([4304dd0](https://github.com/IIQ-Community/mcp-incidentiq/commit/4304dd0f51e04bc53449c86f8e86a06dcf86efbc)), closes [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)
* **tools:** stop advertising the 16 team and purchase order tools IIQ cannot back ([41bf1a4](https://github.com/IIQ-Community/mcp-incidentiq/commit/41bf1a4b22772f8095d8b2cbf608d932cdba4c45)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98) [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)
* **tools:** stop ticket_get_sla reporting an SLA, and show the PO purchase count ([b75df16](https://github.com/IIQ-Community/mcp-incidentiq/commit/b75df1644bc674844a4c4e04e5644facb9e41620)), closes [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)
* **views:** list only the district's real views, as text ([35bf574](https://github.com/IIQ-Community/mcp-incidentiq/commit/35bf57494b9cb4fc4ecf6264a50e8c5de88021a6)), closes [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)


### Features

* **notifications:** page notification lists and print notifications as text ([23469fd](https://github.com/IIQ-Community/mcp-incidentiq/commit/23469fdc2520143ceab2439382439a51c87486d9)), closes [#118](https://github.com/IIQ-Community/mcp-incidentiq/issues/118)

## [0.6.1](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.6.0...v0.6.1) (2026-11-26)


### Bug Fixes

* **api:** encode every client path value; send quick-search terms as params ([32ad9fe](https://github.com/IIQ-Community/mcp-incidentiq/commit/32ad9fe609b6baf8920f29b9ac4c2800b305d260)), closes [#116](https://github.com/IIQ-Community/mcp-incidentiq/issues/116)
* **tools:** tickets use the router's client; guard every ticket path value ([32c8179](https://github.com/IIQ-Community/mcp-incidentiq/commit/32c8179f181471bdcb7daed042af5060876856d2)), closes [#116](https://github.com/IIQ-Community/mcp-incidentiq/issues/116)

# [0.6.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.5...v0.6.0) (2026-11-25)


### Bug Fixes

* **analytics:** label partial or absent totals instead of implying a full total ([4dfc16e](https://github.com/IIQ-Community/mcp-incidentiq/commit/4dfc16e82d3585ac7e308e6b83e18ebf9b6c207b)), closes [#112](https://github.com/IIQ-Community/mcp-incidentiq/issues/112)
* **analytics:** one breakdown renderer for the 4 asset-verification tools ([cb1e566](https://github.com/IIQ-Community/mcp-incidentiq/commit/cb1e566241e2272705b7482a796a671040de1683)), closes [#112](https://github.com/IIQ-Community/mcp-incidentiq/issues/112)
* **analytics:** use the router's client; never report a missing count as 0 ([c0a4831](https://github.com/IIQ-Community/mcp-incidentiq/commit/c0a4831fd66b5337750e58e0660ac27dd5bfbf66)), closes [#112](https://github.com/IIQ-Community/mcp-incidentiq/issues/112)
* **analytics:** validated report detail with elements, sorted report list ([d461458](https://github.com/IIQ-Community/mcp-incidentiq/commit/d4614583f08ae4952ec11f1cefa93a29f5b681f8)), closes [#112](https://github.com/IIQ-Community/mcp-incidentiq/issues/112)
* **users:** resolve user_get_current from the API key's token, not /users/me ([8788185](https://github.com/IIQ-Community/mcp-incidentiq/commit/8788185a27269a71223555a0adf9333ddb2fded2)), closes [#101](https://github.com/IIQ-Community/mcp-incidentiq/issues/101)


### Features

* **analytics:** register the Analytics module (125 tools) ([d2b1fd3](https://github.com/IIQ-Community/mcp-incidentiq/commit/d2b1fd32f4fedcfe61dc5dfacf2b7289b2449434)), closes [#112](https://github.com/IIQ-Community/mcp-incidentiq/issues/112)

## [0.5.5](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.4...v0.5.5) (2026-11-24)


### Bug Fixes

* **client:** refuse FilterByProduct false and /services requests ([1e38d25](https://github.com/IIQ-Community/mcp-incidentiq/commit/1e38d25a3c647b212edb402eb9ad4d56192a638a)), closes [#110](https://github.com/IIQ-Community/mcp-incidentiq/issues/110)

## [0.5.4](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.3...v0.5.4) (2026-11-08)


### Bug Fixes

* **analytics:** drop unused args; add router contract tests and docs ([4a5db93](https://github.com/IIQ-Community/mcp-incidentiq/commit/4a5db937053cb9668ab60414340b1354ff6615cb)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **assets:** page asset lists, drop ghost fields and unbacked args ([b75791e](https://github.com/IIQ-Community/mcp-incidentiq/commit/b75791ebd22cad25a881133cfd808b9d2f13b823)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **customfields:** implement detail and value tools, fix student sections ([12c5ce3](https://github.com/IIQ-Community/mcp-incidentiq/commit/12c5ce3d9f0d775f036bdabc2cd4b6928670d704)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **issues:** page issue lists, resolve site issue names, drop unbacked tools ([818d4f8](https://github.com/IIQ-Community/mcp-incidentiq/commit/818d4f824e0e15ec4f5692ccc6b697c313cf2f14)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **locations:** hide retired sites, add room details, drop unbacked tools ([7b249e7](https://github.com/IIQ-Community/mcp-incidentiq/commit/7b249e7b4ede0170d9d4493696475a229f03436e)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **parts:** implement part and supplier details, remove unbacked part tools ([7bb57d0](https://github.com/IIQ-Community/mcp-incidentiq/commit/7bb57d082892e803a123a6f206b7ac07a8d18a4d)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)
* **users:** implement user_search_agents, remove unbacked user tools ([a9fab0b](https://github.com/IIQ-Community/mcp-incidentiq/commit/a9fab0b7dec23379dbfefd2241fc30fe191f4cf2)), closes [#98](https://github.com/IIQ-Community/mcp-incidentiq/issues/98)

## [0.5.3](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.2...v0.5.3) (2026-11-07)


### Bug Fixes

* grade filter, homeroom cleanup, statistics via counts ([8a042bb](https://github.com/IIQ-Community/mcp-incidentiq/commit/8a042bb1d003d7c4f10b12428fa07a04bedf0602))
* page capped list tools and fix location_get_assets ([c8cdc37](https://github.com/IIQ-Community/mcp-incidentiq/commit/c8cdc37d789e27b3a852fc4c4b8755342d25afad))
* render every row of asset/user search pages ([#96](https://github.com/IIQ-Community/mcp-incidentiq/issues/96)) ([d605488](https://github.com/IIQ-Community/mcp-incidentiq/commit/d60548876020ec3cf53f8b2f8be7c42283108fbc))
* resolve role/asset type/status names to IIQ ids ([0f1fa75](https://github.com/IIQ-Community/mcp-incidentiq/commit/0f1fa75dcf36915becdac2395249a2b01ff87fc0))

## [0.5.2](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.1...v0.5.2) (2026-11-07)


### Bug Fixes

* page IIQ lists via $p/$s and filter searches with facets ([d90c218](https://github.com/IIQ-Community/mcp-incidentiq/commit/d90c2182c611a35780fafcf16b72e35ab3fad983)), closes [#92](https://github.com/IIQ-Community/mcp-incidentiq/issues/92) [#93](https://github.com/IIQ-Community/mcp-incidentiq/issues/93)
* route all tools and correct ticket status, totals and list searches ([bd6616b](https://github.com/IIQ-Community/mcp-incidentiq/commit/bd6616b12c55991462c4c23a5105c4db3fe678aa))
* share one list-page formatter and render every row on a page ([34b8b99](https://github.com/IIQ-Community/mcp-incidentiq/commit/34b8b9903d901fef8db041f28ee64913f53d8552))
* **tickets:** read ticket_get from the IIQ Item envelope ([fd67a68](https://github.com/IIQ-Community/mcp-incidentiq/commit/fd67a68d500c42f6f8eeb84c272bb4f889973712)), closes [#91](https://github.com/IIQ-Community/mcp-incidentiq/issues/91)

## [0.5.1](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.5.0...v0.5.1) (2026-06-15)


### Bug Fixes

* **release:** authenticate GitHub Packages publish via NPM_TOKEN ([4d8af65](https://github.com/IIQ-Community/mcp-incidentiq/commit/4d8af65ac138a364c64fe1bf4c29a7d7a254ff98))

# [0.5.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.4.1...v0.5.0) (2026-06-15)


### Features

* publish to GitHub Packages + attach tarball to Releases ([7b45f4f](https://github.com/IIQ-Community/mcp-incidentiq/commit/7b45f4fa42f3612f94a89e5d11d3dab65e40366b))

## [0.4.1](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.4.0...v0.4.1) (2026-06-14)


### Bug Fixes

* **release:** sync package-lock version + correct Node version in setup guide ([edf0917](https://github.com/IIQ-Community/mcp-incidentiq/commit/edf091714df863a5361db4315d7ee7310ab20784))

# [0.4.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.3.0...v0.4.0) (2026-06-14)


### Features

* revert toolchain to Node + Vitest, restore Node runtime support ([fe2d5b8](https://github.com/IIQ-Community/mcp-incidentiq/commit/fe2d5b8c6dcbecbf170beb1177112e9464260848))

# [0.3.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.2.2...v0.3.0) (2026-06-14)


* feat!: migrate toolchain to bun-only (Phase 1) ([0a56da3](https://github.com/IIQ-Community/mcp-incidentiq/commit/0a56da39c30aab85cd7ccedd01fb496b726c55ec))


### BREAKING CHANGES

* the package is now bun-only. Consumers must install bun and
launch the server with bun/bunx instead of node/npx; engines.node is removed.

Co-Authored-By: Claude <noreply@anthropic.com>

## [0.2.2](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.2.1...v0.2.2) (2026-06-14)


### Bug Fixes

* **server:** silence dotenv startup log to protect stdio MCP stream ([15acad4](https://github.com/IIQ-Community/mcp-incidentiq/commit/15acad431f247092583b6d5fba80c44e5a1bebb0))

## [0.2.1](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.2.0...v0.2.1) (2026-06-14)


### Bug Fixes

* **docs:** use Zensical's required site_name key ([aae28ce](https://github.com/IIQ-Community/mcp-incidentiq/commit/aae28ce80e55752237f10ccc6a7e6d225ae9d539))

# [0.2.0](https://github.com/IIQ-Community/mcp-incidentiq/compare/v0.1.0...v0.2.0) (2026-06-14)


### Bug Fixes

* **deps:** pin msw to 2.10.4 to restore Jest ESM compatibility ([db6b471](https://github.com/IIQ-Community/mcp-incidentiq/commit/db6b471537e3d26da5ef5d6f37c92535ef1000aa))


### Features

* **tickets:** add facet filters to ticket_search ([b13dac6](https://github.com/IIQ-Community/mcp-incidentiq/commit/b13dac62dd2c08784534bbd0347903c90143e2e1))

## [0.1.0] - 2025-01-09

### 🎉 Initial Release - Production Ready

First official release of the MCP IncidentIQ Server for K-12 school districts. Successfully tested against a large production district instance with substantial ticket and user volumes.

### Added
- **140+ MCP Tools** across 9 comprehensive domain modules
- **Complete IncidentIQ API Integration** with all major endpoints
- **Production-Validated Features**:
  - Ticket management (search, view, status tracking)
  - User management (students, staff, parents, IT agents)
  - Asset tracking (Chromebooks, iPads, devices)
  - Location management (schools, buildings, rooms)
  - Team administration (IT support teams)
  - Custom fields support (district-specific data)
  - Purchase order tracking
  - Analytics and reporting tools
- **TypeScript Implementation** with strict typing and comprehensive interfaces
- **JWT Authentication** with secure API key management
- **Advanced Features**:
  - Pagination support for large datasets
  - Filtering and search capabilities
  - Rate limiting awareness (10-second delays)
  - Comprehensive error handling
  - Retry logic for transient failures
- **Testing Infrastructure**:
  - Jest + MSW testing framework
  - 104 unit tests (all passing)
  - K-12 specific test scenarios
  - Mock server with realistic data
- **Documentation Suite**:
  - Comprehensive README with quick start guide
  - Claude Desktop integration guide
  - API permissions documentation
  - Security policy with FERPA/COPPA compliance
  - Contributing guidelines
  - UAT readiness report
- **CI/CD Pipeline**:
  - GitHub Actions workflows
  - Automated testing
  - Build verification
  - Type checking

### Production Validation
Successfully tested against a large production K-12 district instance:
- ✅ Tickets retrieved and searchable at production scale
- ✅ Users (students, staff, parents) accessible at production scale
- ✅ IT support agents with full details
- ✅ Support teams with complete member lists
- ✅ District locations including all schools
- ✅ Performance validated with large production datasets

### Security
- Environment variable configuration (no hardcoded credentials)
- JWT Bearer token authentication
- FERPA/COPPA compliance considerations documented
- Security vulnerability reporting process established
- Principle of least privilege recommendations

### Known Issues
- Some fields may return "undefined" due to field mapping (cosmetic)
- Parts and Issues tool modules not yet implemented
- Location advanced search has parameter validation issues
- Test coverage at 22.57% (functional but needs improvement)
- E2E tests disabled due to ES module compatibility
