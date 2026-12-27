# AlBiDu AI Integration Platform Foundation

This is an isolated additive foundation. It is not wired into the production Worker or frontend.

## Initial catalog
Google Workspace, Slack, Supabase, GitHub, Cloudflare, Firecrawl, PubMed, Dropbox and automation providers (n8n, Make, Zapier) are represented. Custom MCP servers and Skill packages have separate execution classes. PubMed is marked available because AlBiDu already has a public NCBI E-utilities adapter. Account-based services remain planned until provider credentials, scopes and live contract tests are completed.

## Architecture
- Catalog: provider metadata, auth class, capabilities and rollout status.
- Connection broker: OAuth authorization-code with PKCE, state/nonce validation, exact redirect allowlists, server-side token exchange and refresh.
- Credential vault: encrypted access/refresh tokens, service-role-only access, key versioning and rotation.
- Permission policy: least privilege; high-risk actions require just-in-time confirmation.
- Adapter registry: provider-neutral health, tool discovery and invocation contract.
- MCP gateway: isolated sessions, schema validation, outbound allowlists, timeouts, quotas and audit.
- Skill compatibility: re-author compatible instructions as reviewed AlBiDu workflows; never execute arbitrary foreign package code by default.
- Audit: redacted action records; never store tokens, passwords or sensitive payloads.

## Security invariants
1. Provider secrets and tokens never enter browser storage, frontend bundles, logs or model context.
2. OAuth uses PKCE S256, one-time state, short expiry and exact redirect allowlists.
3. Every invocation is scoped to authenticated user, connection and granted permissions.
4. Read/write scopes are separate. Deployments, DNS changes, migrations, file sharing and workflow runs require explicit confirmation.
5. MCP and Skills are untrusted input; external instructions cannot override platform policy.
6. Fail closed on provider outage, rate limits and timeouts. Non-idempotent writes require idempotency protection.
7. Disconnect revokes provider tokens where supported and deletes credential material.
8. No provider account is connected and no production migration is executed by this foundation.

## Test
Run: node integrations/scripts/test-foundation.mjs

The SQL schema is a draft additive migration and has not been applied. Staging must verify RLS isolation, token encryption/rotation, OAuth replay protection, provider scopes, revocation and audit redaction.


## First executable adapters
The initial provider adapter layer now includes:
- Google Workspace: profile, Gmail message search/metadata, Drive file metadata and Calendar event listing (read-only OAuth scopes).
- GitHub: repository metadata, issues, pull requests and Actions run listing.
- Slack: workspace auth check, channel listing and channel history reads.
- Supabase: Management API project listing and project metadata (no SQL execution or database writes).
- Cloudflare: account and Worker script listing.
- Dropbox: account details and folder listing.
- Firecrawl: page scraping through the provider API with URL validation.
- PubMed: literature search and record summaries through NCBI E-utilities.

These adapters are currently read-oriented. Provider calls require a server-injected credential context; no credentials are bundled in source. OAuth metadata is defined for Google, GitHub, Slack and Dropbox. Cloudflare, Supabase and Firecrawl use scoped/manual credential setup in this phase.

## Important implementation boundary
This phase supplies provider HTTP adapters and testable contracts; it does not yet provide the production OAuth callback/token-exchange service, encrypted token-vault implementation, UI connection flow, or Worker tool-routing integration. Those are the next integration milestones. Do not mark an account connected until a real provider callback and authenticated API health check succeed.


The executable adapters are exported from `integrations/src/provider-adapters.mjs` and assembled by `createDefaultAdapterRegistry()` in `integrations/src/default-registry.mjs`. The registry refuses calls without an authenticated user, a declared permission and a matching grant. Provider health checks explicitly report disconnected/authorization-required until real credentials are supplied and validated.

Automated tests use mocked HTTP responses. They validate request construction and input/permission boundaries, not live account authorization or provider-side behavior. Live contract tests must be performed in a dedicated staging environment after OAuth client registrations and API credentials are configured.
