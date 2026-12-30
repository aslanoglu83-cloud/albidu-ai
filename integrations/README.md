# AlBiDu AI Integration Platform Foundation

This is an isolated additive integration module. The feature branch adds a dedicated Worker `/integrations/*` action namespace and a separate Eklentiler UI loader; neither is active in production until PR review, migration approval and deployment.

## Initial catalog
Google Workspace, Slack, Supabase, GitHub, Cloudflare, Firecrawl, PubMed, Dropbox and automation providers (n8n, Make, Zapier) are represented. Custom MCP servers and Skill packages have separate execution classes. PubMed is marked available because AlBiDu already has a public NCBI E-utilities adapter. GitHub OAuth is connected in staging for one test account; Google OAuth client configuration is present but consent/token exchange is untested; Slack credentials and other account-provider live tests remain pending.

## Architecture
- Catalog: provider metadata, auth class, capabilities and rollout status.
- Connection broker: OAuth authorization-code with PKCE, state/nonce validation, exact redirect allowlists, server-side token exchange and refresh.
- Credential vault: AES-256-GCM encrypted access/refresh tokens, service-role-only access and key-version metadata. A storage-neutral, compare-and-swap rotation engine is implemented with mocked regression tests; its Worker/Supabase adapter, keyring configuration and staging execution remain pending.
- Permission policy: least privilege; high-risk actions require just-in-time confirmation.
- Adapter registry: provider-neutral health, tool discovery and invocation contract.
- MCP gateway: isolated sessions, schema validation, outbound allowlists, timeouts, quotas and audit.
- Skill compatibility: re-author compatible instructions as reviewed AlBiDu workflows; never execute arbitrary foreign package code by default.
- Audit: redacted action records; never store tokens, passwords or sensitive payloads.

## Security invariants
1. Provider secrets and tokens never enter browser storage, frontend bundles, logs or model context.
2. OAuth uses PKCE S256, one-time state, short expiry and exact redirect allowlists.
3. Every invocation is scoped to authenticated user, connection and granted permissions.
4. Read/write scopes are separate. Only read tools are exposed in this phase. Deployments, DNS changes, SQL/migrations, file-content access, sharing and workflow execution are not available; any future write capability requires separate scopes, confirmation and audit.
5. MCP and Skills are untrusted input; external instructions cannot override platform policy.
6. Fail closed on provider outage, rate limits and timeouts. Non-idempotent writes require idempotency protection.
7. Disconnect first marks the connection revoked, attempts provider-side revocation for Google/GitHub/Slack, then deletes locally stored credential material. The UI reports when remote revocation could not be confirmed.
8. One GitHub account is connected to the dedicated staging environment solely for OAuth validation. No other provider account or production account is connected, and no production migration is executed.

## Test
Run: node integrations/scripts/test-foundation.mjs

Credential rotation regression tests: `node integrations/scripts/test-credential-rotation.mjs`. These use mocked storage and ephemeral test keys; they do not rotate staging or production credentials.

The four additive SQL migrations listed in `STAGING-SETUP.md` have been applied to the dedicated staging Supabase project and verified. The two-user staging RLS harness passed, including per-user connection/grant isolation, approved-manifest visibility, denied client mutations, credential/OAuth/lock secrecy, audit protection and service-role access. This does not validate live OAuth providers, staging token encryption/rotation, refresh/revocation behavior or production deployment. Those remain pre-release gates.


## First executable adapters
The initial provider adapter layer now includes:
- Google Workspace: profile, Gmail message search/metadata, Drive file metadata and Calendar event listing (read-only OAuth scopes).
- GitHub: public repository metadata, issues, pull requests and Actions run listing; private repositories are not accessible.
- Slack: workspace auth check, public channel listing and authorized channel history reads; no `users:read` or message-write scope.
- Supabase: Management API project listing and project metadata (no SQL execution or database writes).
- Cloudflare: account and Worker script listing.
- Dropbox: account and folder/file metadata only; no file-content reads, uploads or sharing.
- Firecrawl: disabled; no outbound scraping requests until DNS/IP pinning, redirect validation and private-network SSRF protections are independently reviewed.
- PubMed: literature search and record summaries through NCBI E-utilities.

These adapters are currently read-oriented. Provider calls require a server-injected credential context; no credentials are bundled in source. OAuth metadata is defined for Google, GitHub, Slack and Dropbox. Cloudflare, Supabase and Firecrawl use scoped/manual credential setup in this phase.

## Worker and UI integration (feature branch)
The feature branch now includes:
- Worker actions: `integrations.catalog`, `integrations.connections.list`, `integrations.oauth.start`, `integrations.connections.disconnect`, `integrations.invoke`, and MCP manifest/connection/grant administration. `integrations.mcp.invoke` is intentionally fail-closed with HTTP 503 until a separately reviewed DNS/IP-pinned egress service is implemented and validated in staging.
- OAuth callback route: `/integrations/oauth/callback`, with a database-backed one-time state consume RPC.
- Encrypted PKCE verifier storage, AES-256-GCM token storage, provider scope reconciliation and refresh-token rotation when supported. Per-connection database locks serialize concurrent refreshes.
- A separate `integrations/ui.js` module loaded by the app, with Google Workspace, GitHub and Slack consent buttons and server-confirmed connection state.
- GitHub OAuth is intentionally limited to read-only identity scopes and public repository data. Private repository access needs a separately installed fine-grained GitHub App.
- Provider tool invocation fails closed until the dedicated `INTEGRATION_RATE_LIMITER` binding is configured. Custom MCP tool invocation is separately disabled with HTTP 503: the current Cloudflare global `fetch` wrapper does not satisfy the DNS/IP pinning contract below.

Required Worker configuration (not provisioned by this PR):
- `INTEGRATION_ENCRYPTION_KEY`: base64 encoding of exactly 32 random bytes.
- `INTEGRATION_OAUTH_REDIRECT_URI`: exact HTTPS Worker callback URL.
- `INTEGRATION_APP_URL`: exact AlBiDu Pages URL.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET`.
- Existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

Do not provision production secrets, apply the SQL migration, connect provider accounts or deploy without separate approval. Do not mark an account connected until the callback, encrypted token persistence and provider API health check succeed.


The executable adapters are exported from `integrations/src/provider-adapters.mjs` and assembled by `createDefaultAdapterRegistry()` in `integrations/src/default-registry.mjs`. The registry refuses calls without an authenticated user, a declared permission and a matching grant. Provider health checks explicitly report disconnected/authorization-required until real credentials are supplied and validated.

Automated tests use mocked HTTP responses. They validate request construction and input/permission boundaries, not live account authorization or provider-side behavior. Live contract tests must be performed in a dedicated staging environment after OAuth client registrations and API credentials are configured.


## MCP and Skills compatibility boundary
- `integrations/src/untrusted-extension-manifests.mjs` validates declarative MCP server manifests and instruction-only Skill packages.
- MCP manifest validation requires HTTPS, an exact hostname allowlist, no IP literals or URL credentials, bounded tool definitions and a strict JSON Schema subset. A separate limited HTTP transport implements initialize, initialized notification, tools/list and tools/call with redirect denial, bounded streaming responses, session-ID validation, protocol checks and local argument validation. The Worker supports manifest review, connection registration and per-tool grants, but live MCP invocation deliberately returns HTTP 503 until a separately reviewed DNS/IP-pinned egress service is implemented and proven in staging. The current Cloudflare global `fetch` wrapper is not considered sufficient for untrusted MCP destinations.
- Skill packages may contain bounded plain-text/Markdown instructions only. Executable fields, shell commands, scripts and active HTML are rejected. Validated Skills are marked `instruction_only` and `requiresReview`; they never execute package code.
- Skill instructions remain untrusted user content and cannot override AlBiDu policy or receive tools unless separately authorized.
- Firecrawl scraping is disabled and makes no network request until the remote fetcher's DNS, redirect, private-network and DNS-rebinding protections have passed independent verification. Worker-side URL checks alone cannot guarantee where a remote scraping service connects.
- CI includes mocked transport contract and adversarial argument tests. These do not prove network-boundary security or live server compatibility. Live invocation remains disabled; do not enable it or expose it to users until DNS/IP pinning, TLS hostname validation, DNS-rebinding defenses, private-address rejection, timeout/size limits and the full staging permission/revocation flow have passed independent review.


## Versioned credential encryption and staging rotation

The integration Worker supports a versioned AES-256-GCM keyring:
- `INTEGRATION_ENCRYPTION_KEY` is the active 32-byte base64 key.
- `INTEGRATION_ACTIVE_KEY_VERSION` identifies the active key version (defaults to `v1` for backward compatibility).
- `INTEGRATION_ENCRYPTION_KEYRING` is a JSON object mapping retained old versions to their base64 keys. Keep every old key until all credential rows and unexpired OAuth transactions using it have been migrated or expired.
- New OAuth verifiers and provider tokens are encrypted with the active key; reads select the key matching the row's recorded version.

A staging-only runner is provided at `integrations/scripts/rotate-staging-credentials.mjs`. It is hard-pinned to staging project `zsjleevjjaruwtuavttq`, performs a full decrypt/re-encrypt validation in dry-run mode by default, and uses conditional PATCH filters for compare-and-swap when explicitly enabled. Real writes require both `--apply` and `STAGING_ROTATION_CONFIRM=YES`. It never retires old keys and does not rotate OAuth verifier rows; those short-lived transactions must expire before old-key retirement.

Local staging runner inputs (never put values in source control or chat):
- `STAGING_SUPABASE_URL`
- `STAGING_SUPABASE_SERVICE_ROLE_KEY`
- `INTEGRATION_ACTIVE_KEY_BASE64`
- `INTEGRATION_ACTIVE_KEY_VERSION`
- `INTEGRATION_KEYRING_JSON`

Tests:
- `node integrations/scripts/test-credential-keyring.mjs`
- `node integrations/scripts/test-credential-rotation.mjs`

The runner has not been executed against staging data. No staging or production credential rows have been changed. Do not remove old key versions until a separately approved staging rotation, a second verification pass, and OAuth transaction expiry checks are complete.

## Current chat-orchestration boundary

The authenticated Worker exposes the provider invocation gateway, and the Eklentiler UI currently offers an explicit read-only public GitHub repository listing action. AlBiDu chat currently has **limited deterministic, read-only natural-language routing** for Gmail message metadata, Google Drive file metadata, Google Calendar event listings and GitHub public repositories. These routes use explicit intent/keyword checks and the authenticated integration gateway; they do not yet provide general model-driven tool selection, multi-step agent planning or arbitrary tool chaining. Slack adapters are implemented as read-only API capabilities, but Slack is not yet routed from chat. Google and Slack live OAuth/provider lifecycle verification remains pending. Do not describe this limited routing as a general-purpose connected-tool agent. Do not describe account connection alone as proof that the assistant can already use every connected service.
