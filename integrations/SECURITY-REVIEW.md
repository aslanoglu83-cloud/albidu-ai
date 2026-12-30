# Integration pre-production security gate

This checklist is mandatory before provisioning production OAuth secrets, connecting real accounts, merging or deploying. The four approved additive migrations have already been applied and verified in the isolated staging Supabase project only. The staging two-user RLS harness has passed. No production migration, secret provisioning, account connection, merge or deployment is authorized by that staging result.

## Current implementation boundary
- Worker routes and Eklentiler UI are implemented on the feature branch. The current PR head was deployed to the isolated staging Worker on 2026-12-29 as version `51254dcf-6ec2-4c44-a3fc-b8e97d9b504e`; production remains unchanged.
- Read-only chat-routing contracts exist for Gmail metadata, Drive, Calendar and GitHub, and their current-head tests pass. The connected-provider invocation gateway and full assistant tool-selection/orchestration path still require authenticated end-to-end validation; GitHub public repository listing is also exposed as an explicit Eklentiler UI action. Google Workspace and Slack live account flows remain unverified.
- The four additive integration migrations were applied to the dedicated staging project in chronological order and verified. No production database changes have been applied.
- Staging-only Google and GitHub OAuth clients and their Worker secrets are configured. The GitHub OAuth consent/callback flow successfully connected an account to staging on 2026-12-29. Google consent/token exchange has not yet been verified; Slack OAuth credentials and live connection testing remain pending. No production OAuth clients or secrets are provisioned.
- Draft legal-policy pages now exist at `/kvkk-aydinlatma.html`, `/gizlilik.html`, `/kullanim-kosullari.html` and `/cerezler.html`, and links are present on the sign-in/register overlay. They are explicitly marked as drafts and carry `noindex,nofollow`; they are not yet approved or published as final legal terms. Google OAuth branding still has blank Privacy Policy and Terms URLs. Do not enter these draft URLs or claim production OAuth verification is ready. This continues to block public production OAuth publication/verification for Gmail and Drive restricted scopes.
- One GitHub account was connected to the staging integration service and the user previously confirmed one public repository was listed through the staging UI. After the latest Worker deployment, repeat the authenticated invocation test and verify token refresh, revocation, disconnect and audit persistence. No Google or Slack account connection has been verified.
- The public GitHub repository endpoint was checked from the local environment and returned HTTP 200 with one public repository. This validates the public endpoint shape only; it does not replace an end-to-end invocation using the encrypted AlBiDu connection token.
- Provider-side token revocation is implemented for Google, GitHub and Slack; live provider behavior still requires staging verification. Versioned AES-256-GCM keyring support is now wired into the Worker for credentials and OAuth PKCE verifiers. A staging-project-pinned rotation runner performs dry-run decrypt/re-encrypt validation by default and supports conditional compare-and-swap writes only behind two explicit local confirmations. The runner has not been executed against staging rows; no key or credential has been rotated. Per-connection database refresh locks are present in the applied staging schema; concurrent refresh behavior still requires staging verification.
- The staging Worker has a dedicated `INTEGRATION_RATE_LIMITER` binding configured. This removes the missing-binding fail-closed condition, but does not by itself prove live provider tool invocation, rate-limit behavior or audit persistence.
- The current staging Worker settings view does not show an `ADMIN_EMAIL` variable. The Worker now authorizes admin-only actions from server-managed Supabase `app_metadata.role === "admin"`; an exact `ADMIN_EMAIL` match remains a fallback. The frontend quota display uses the same server-managed role. A live admin-endpoint check is still required.
- A lightweight scan of the current public repository snapshot found no common GitHub, Slack, Google API, Stripe or Supabase token patterns and no PEM private-key markers. This is a pattern-based check, not a replacement for GitHub secret scanning or provider-side credential rotation.
- A second scan decoded JWT-shaped strings in the repository snapshot and found no payloads with `service_role`, `supabase_admin` or `admin` roles. This does not scan Git history or replace provider-side secret scanning.
- User-editable `user_metadata.role` is explicitly ignored for authorization; regression tests require `app_metadata.role` or the configured email fallback.
- The active-task SQL trigger previously exempted a hard-coded email, which did not match the server-managed admin-role check. The source migration and task-limit test now use `auth.users.raw_app_meta_data->>'role' = 'admin'`. Additive migration `20261231143000_admin_role_task_limit.sql` was applied to the dedicated staging project on 2026-12-29. `supabase/tests/verify_task_limits.sql` passed: admin role is exempt, standard users are limited to three active tasks, and completion/cancellation reopens capacity. No production SQL was applied.

## Persistent memory schema follow-up (2026-12-29)
- Worker code reads and writes `public.user_memories` using the service-role REST client after validating the caller's Supabase Bearer token. The feature branch now includes additive migration `supabase/migrations/20261229170000_user_memories.sql`.
- The migration defines the columns used by the Worker, a cascading FK to `auth.users`, unique `(user_id,memory_key)`, bounded/validated text fields, RLS, an explicit deny policy for `anon` and `authenticated`, and service-role-only table grants.
- `supabase/tests/verify_user_memories_security.sql` checks the expected columns, cascade FK, unique constraint, RLS, deny policy and grants.
- Neither migration nor verification SQL has been executed against staging or production at this point. Before applying, inspect the current staging table/catalog state to avoid masking an incompatible pre-existing table. Run the verification SQL after migration and record the exact PASS result. Do not apply to production as part of this PR work.

## Staging configuration
Use a separate Supabase project, Cloudflare Worker and OAuth applications. Never test with production credentials.
- `INTEGRATION_ENCRYPTION_KEY`: 32 random bytes encoded as base64; store as a Worker secret.
- `INTEGRATION_OAUTH_REDIRECT_URI`: one exact HTTPS callback URL.
- `INTEGRATION_APP_URL`: exact AlBiDu Pages origin/path.
- Separate Google, GitHub and Slack OAuth client IDs/secrets.
- Existing Supabase service-role key, available only to the Worker.
- Dedicated rate-limit binding with per-user and per-provider limits.

## Required security tests

### Identity and row isolation
- User A cannot list, read, invoke, disconnect or refresh User B's connections.
- Authenticated clients cannot insert or update connection metadata or set `status=connected`.
- Authenticated and anonymous clients cannot read credentials or OAuth transactions.
- Only the Worker service role can create credentials, consume OAuth transactions or write audit records.
- Connection IDs supplied by a client are always revalidated against the authenticated user.

### OAuth and callback
- State mismatch, expired state, replayed state and unknown provider all fail closed.
- The consume RPC allows exactly one successful callback for a state hash, including concurrent replay attempts.
- Redirect URI mismatch, HTTP redirect, wrong provider binding and missing PKCE verifier fail closed.
- Provider denial and callback errors create no connection.
- The authorization code, PKCE verifier, access token and refresh token never appear in browser storage, app JSON, audit metadata or application logs.
- Provider scopes returned by the provider are compared with the requested scopes; omitted or reduced scopes do not create a connected record.
- GitHub's optional OAuth `iss` callback parameter is checked against `https://github.com/login/oauth` when present; duplicate `iss` parameters are rejected.
- Slack OAuth requests only channel-read and history-read scopes; `users:read` is not requested because workspace identity is checked with `auth.test`. Dropbox requests only `account_info.read` and `files.metadata.read`; no content-read or write scopes are requested.
- The post-exchange identity health check must succeed before status becomes connected.

### Credential vault and lifecycle
- AES-GCM authentication fails if user ID, connection ID, provider ID, token kind or key version changes.
- Invalid key length, malformed IV/ciphertext and corrupted ciphertext fail closed.
- Expired access tokens refresh only on the server; rotated refresh tokens replace the old ciphertext atomically.
- Concurrent refresh attempts use a service-role-only per-connection database lock with a bounded lease; staging must verify lock contention, expiry, crash recovery and refresh-token rotation.
- Disconnect marks the connection revoked before deleting local credentials; revoked connections cannot invoke tools.
- Provider-side token revocation is attempted for Google, GitHub and Slack. Staging must test valid, expired, already-revoked and provider-outage cases; if remote revocation is unconfirmed, the UI must direct the user to the provider's security settings.
- The rotation engine must be wired to a service-role-only paginated credential reader and atomic compare-and-swap updater; no plaintext may enter logs or persistence calls.
- Keep old key versions available until every credential row and every still-valid OAuth transaction encrypted with that version has expired or been safely re-encrypted. OAuth transactions are short-lived and must not become undecryptable during a key cutover.
- Test partial batches, concurrent token refresh conflicts, missing/corrupt old keys, rollback/retry, and old/new ciphertext before production use. Do not retire an old key while any live row references it.

### Provider permissions and outbound calls
- Google scopes remain read-only and limited to the approved Gmail/Drive/Calendar surfaces.
- GitHub OAuth remains identity-only; repository endpoints are public data only. Private repositories require a separately installed fine-grained GitHub App.
- Slack scopes remain read-only; test public/private channel visibility and workspace restrictions.
- Unknown tool names, missing permissions, unsupported writes and malformed inputs are rejected.
- Firecrawl SSRF tests include localhost, private IPv4/IPv6, link-local, metadata endpoints, redirects to private hosts, DNS rebinding and non-HTTP protocols. Current hostname checks alone are not sufficient for production SSRF assurance.
- Provider timeouts, 401/403, 429, 5xx and malformed responses fail closed without leaking tokens.

### Quotas, audit and operations
- Missing rate-limit binding blocks invocation.
- Rate limits are enforced per user and provider, including bursts and concurrent requests.
- Every allowed, denied, successful and failed invocation is audited with redacted metadata.
- Audit persistence failure blocks the operation.
- Logs contain no OAuth codes, state values, credentials, email bodies or private file contents.
- Verify cleanup of expired OAuth transactions and orphaned connection/credential rows.
- Run two-user, provider outage, replay, refresh rotation and disconnect tests in staging before release.

## Release gate
Do not merge, apply production SQL, provision production secrets, connect production accounts or deploy production until all applicable tests above pass and the review results are recorded. Staging deployments and staging-only tests are permitted under the isolated staging configuration.

## Additional MCP, Skills and Firecrawl gates
- Firecrawl invocation is now disabled by default. The adapter exposes no tools and makes no outbound request until provider-side DNS resolution, redirect handling, IPv4/IPv6 private-range blocking, metadata endpoint protection and DNS-rebinding behavior have been independently verified. A Worker-side hostname check cannot prove the destination that Firecrawl's remote fetcher ultimately contacts.
- Added declarative MCP manifest validation: HTTPS-only endpoint, exact hostname allowlist, no IP literals or credentials in URLs, strict root/tool/schema allowlists, bounded numeric/string/array constraints and `additionalProperties:false` for tool input objects.
- Added a separate limited MCP HTTP transport implementing protocol initialization, initialized notification, tool discovery and tool calls. It rejects redirects, caps time and request/response sizes, validates session identifiers and JSON-RPC envelopes, compares discovered tools against the approved manifest and validates arguments locally before any tool-call request. Mocked tests cover malformed sessions, protocol mismatch, redirects, oversized responses and invalid arguments.
- Added declarative Skill manifest validation: bounded plain-text/Markdown instructions only; executable fields, scripts, shell commands and active HTML are rejected. Skills are tagged `instruction_only` and `requiresReview`; this validator does not execute code or grant tools.
- The MCP transport is an isolated module only: it is not connected to the Worker gateway, user connection persistence, per-user quotas or audit path. It has not passed live-server compatibility testing. It is not production-ready. Before enabling it, the platform must enforce DNS/IP checks at connection time, administrator-managed egress allowlists, TLS verification, per-user quotas, tool-level permissions, output limits and audit. Worker gateway integration remains blocked until these controls exist.
- Skill instructions must remain untrusted data, be isolated from system/developer policy, and never be concatenated as privileged instructions. Tool access must be separately granted by AlBiDu permissions.
- CI includes regression tests for these fail-closed boundaries.


## Versioned credential keyring — implementation status

- Worker reads credential ciphertext using the row's `encryption_key_version`, reads OAuth PKCE verifier ciphertext using the transaction's recorded key version, and encrypts new tokens/verifiers using the configured active key version.
- `INTEGRATION_ENCRYPTION_KEY` remains the active 32-byte base64 key. `INTEGRATION_ACTIVE_KEY_VERSION` defaults to `v1` for backward compatibility. `INTEGRATION_ENCRYPTION_KEYRING` is a JSON map of retained prior key versions to their base64 keys. All retained keys must be validated and stored only as Worker secrets.
- `integrations/scripts/rotate-staging-credentials.mjs` is pinned to the staging Supabase project. Default execution is read-only dry-run; real PATCH writes require both `--apply` and `STAGING_ROTATION_CONFIRM=YES`. The PATCH predicates compare the key version and all ciphertext/IV values so concurrent token refresh changes are not overwritten.
- The runner currently targets `integration_credentials` only. OAuth transaction rows are intentionally not rewritten; their maximum validity is 15 minutes. Keep their old key in the Worker keyring until every transaction using it has expired. Do not retire an old key based only on the credential table scan.
- Required staging gates before any real rotation: validate active and retained key versions; run dry-run and inspect aggregate counts; confirm no unexpected missing/corrupt-key failures; separately approve the write run; verify a second scan reports zero rows needing rotation; verify a test OAuth callback can still decrypt a live, unexpired verifier; then retain the old key until all relevant transactions expire. Production remains prohibited.
- Current result: Worker keyring integration and mocked keyring/rotation tests are committed to PR #12; real staging rotation and old-key retirement remain unperformed. They must be separately verified before production use.


## Current-head verification update — 2026-12-29

- Downloaded and audited the exact current PR branch source independently of the older local working copy.
- `node scripts/validate.mjs` passed; HTML ID check reported 71 unique IDs and the inline JavaScript syntax check passed.
- `node scripts/validate-reminders.mjs` passed all 30 static contract checks.
- All integration/MCP test scripts passed except `test-staging-rls.mjs`, which is a destructive real-database harness and was not rerun because its explicit staging-only environment confirmation and credentials were not present in that process. The RLS contract test passed; the earlier dedicated staging RLS harness result remains recorded separately.
- Worker test results: connected-service read routing 18 checks passed; Gmail metadata routing 12 checks passed; research routing 7 cases passed; staging Wrangler target isolation 14 assertions passed.
- `node --check worker/src/index.js` and `node --check integrations/src/provider-adapters.mjs` passed.
- `wrangler deploy --dry-run --config wrangler.staging.toml` passed. The current PR head was then deployed only to `albidu-ai-staging-api`; version `51254dcf-6ec2-4c44-a3fc-b8e97d9b504e`.
- Staging smoke responses: OPTIONS 204, GET 405, unauthenticated POST 401. These confirm basic route and auth behavior only, not successful authenticated user flows.
- Production release remains blocked by absent production OAuth clients/secrets/encryption key and integration bindings; Google OAuth production verification/policy publication; missing authenticated end-to-end provider lifecycle tests; and production Supabase migration-history reconciliation.


## Legal-document implementation update — 2026-12-29

- Four separate draft pages have been added: KVKK information notice, privacy/data protection policy, terms of use, and cookie/browser-storage policy.
- The sign-in/register overlay links to all four pages. No acceptance checkbox has been added while the linked terms remain draft text; do not represent a draft as an agreed final contract.
- All draft pages intentionally include a prominent review warning and `noindex,nofollow`. They must remain drafts until the production data map, retention/deletion schedule, international-transfer mechanisms, active provider inventory, cookie inventory, consumer/payment flows and legal review are complete.
- CI now runs `scripts/validate-legal-pages.mjs` to check the four pages, draft warnings, noindex protection, controller contact details and sign-in-page links. This is a structural regression test only; it does not certify legal compliance.
- Google OAuth Privacy Policy and Terms URLs remain unset. Do not submit draft URLs for OAuth verification or remove noindex until the final documents have been reviewed and approved.


## Data-flow review update — 2026-12-29

- Added `legal/DATA-FLOW-REVIEW.md` as an internal technical inventory based on the current frontend, Worker, integration API and Supabase migrations.
- Confirmed in source: conversations are persisted in Supabase `conversations`; account preferences in `user_settings`; persistent memory in `user_memories`; tasks/notifications in `user_tasks` and `user_notifications`; workspace/project/library/code and pinned/active conversation identifiers include browser `localStorage` storage.
- Confirmed schema design: OAuth access/refresh tokens are encrypted into `integration_credentials`; connection metadata and audit records are separate tables. Staging-only RLS harness passed earlier; production state remains unverified.
- No general category-based retention/deletion schedule was found in the inspected migrations. OAuth transaction cleanup after its expiry is not a retention policy for other user data. Account deletion and backup erasure have not been proven end-to-end.
- The privacy draft now distinguishes account-side persistent records from browser-local workspace data and identifies the architecture's third-party providers without asserting that every provider is enabled in production.
- Legal publication remains blocked pending retention/deletion design, production provider/region inventory, KVKK international-transfer assessment, cookie inventory, end-to-end deletion/revocation tests and legal review.


## User deletion controls update — 2026-12-29

- Added an owner-scoped conversation deletion action to the frontend history. It requires explicit confirmation, filters by both conversation ID and authenticated user ID, verifies the deleted row, clears the active conversation when applicable, and removes the local pinned reference.
- Added structural regression assertions for the deletion contract in `scripts/validate.mjs`.
- Existing task RLS allows users to delete only their own tasks; notification deletion is intentionally denied to authenticated clients.
- Worker exposes memory record deletion and explicit-confirmation memory clearing actions, but the complete user-facing memory management UI is not yet verified.
- No account self-deletion flow exists in settings. Do not add a production account-deletion endpoint until the complete production schema (including memory, billing, wallet, quota and audit tables), auth re-verification requirements, cascade behavior and backup retention are reconciled.
- Provider-side OAuth revocation can return `not_confirmed` or `failed`; do not describe every disconnect as confirmed provider revocation.

## Staging verification update — 2026-12-29 (late session)

- The currently deployed staging Worker version was rechecked with Wrangler: `3eb5bba6-b915-472f-af8b-d7797c72eb4f` (100% traffic). This is a staging-only deployment; no production Worker was changed.
- Persistent-memory save/read was exercised through the authenticated staging chat. The first request loaded one existing memory; after the explicit save request, a fresh conversation loaded two memories and returned the exact verification token `STAGING-PERSIST-TEST-2026-1229`. No memory load errors were reported. This confirms the application-level save/read path; it is not a substitute for a separate row-level database inspection or a two-user memory-isolation test.
- Staging HTTP smoke checks returned the expected results: GET 405, CORS OPTIONS 204, unauthenticated POST 401. The local staging frontend returned HTTP 200.
- A Wrangler staging dry-run completed successfully and confirmed the dedicated AI, chat-rate-limit and integration-rate-limit bindings. No production config was used.
- Current PR head `f21a97bb8512bda8fc74081e19e54326db54bcc9` has successful GitHub Actions Quality Checks and reminder/task validation runs. Local validation also passed after synchronizing the local `index.html` to the exact PR branch version: frontend structural/syntax validation, 16 integration/MCP test scripts, four Worker routing/config test scripts, Worker syntax check, and all 30 reminder/task static contracts.
- Staging credential inventory contains Google and GitHub OAuth client entries but no Slack OAuth client entries. Google OAuth consent/token exchange has not been verified; Slack OAuth cannot be tested until a Slack app/client is provisioned. Dropbox and other optional providers also lack live account credentials. Do not invent or insert placeholder secrets.
- PR #12 remains open and draft. Production merge/deployment remains blocked by the documented live-provider, security, legal-publication, retention/deletion and end-to-end verification gates.

## Staging health endpoint — 2026-12-30

- Added a public, read-only `GET /health` and `HEAD /health` liveness endpoint. It reports only service availability, environment label and timestamp; it does not expose credentials, user data or dependency configuration.
- Updated CORS method advertisement to include `GET, HEAD, POST, OPTIONS`.
- Deployed to the staging Worker only. Staging deployment version: `b7cf2501-82c4-41f8-aadb-7a061b941d3b`.
- Live checks after deployment: `GET /health` returned 200; `HEAD /health` returned 200; `OPTIONS` returned 204; unauthenticated root POST returned 401; root GET returned 405 because the chat API intentionally requires POST. The local staging frontend continues to return 200.
- Some immediate repeated edge requests returned the prior CORS method header while others returned the updated header; allow time for edge propagation and repeat the header check before treating rollout as fully consistent.
- These status codes are intentional API/security behavior, not application faults. The health route provides a proper 200 endpoint for uptime monitoring without weakening authentication.


## Current PR-head verification update — 2026-12-30

- Verified PR #12 head commit `7324e15fc9fef909ff2653e459b672dff49d6092`. GitHub Actions **AlBiDu AI - Quality Checks** and **Validate AlBiDu reminder feature** both completed successfully for this exact head.
- Local frontend validation passed: 77 unique HTML IDs and inline JavaScript syntax validation.
- Reminder/task static contract validation passed all 30 checks.
- Worker entrypoint syntax validation passed.
- Worker routing/config tests passed: research 7 cases, Gmail metadata routing 12 checks, connected-service read routing 18 checks, and staging Wrangler isolation 14 assertions.
- All 15 non-destructive integration/MCP test scripts passed, including credential keyring/rotation unit tests, provider adapters, MCP authorization/transport/invocation contracts, migration security and untrusted manifest validation. The destructive live staging RLS harness and external Cloudflare MCP egress probe were not rerun in this pass.
- Live staging checks: `GET /health` returned 200 with `status=ok` and `environment=staging`; unauthenticated integration catalog POST returned 401; CORS OPTIONS returned 204. These are liveness and access-control checks, not authenticated provider lifecycle tests.
- The local test process did not have staging Supabase service credentials or credential-keyring material in its environment. Therefore no live staging RLS harness, credential-rotation dry-run, OAuth lifecycle, token-refresh, provider-revocation or authenticated invocation test was run in this pass.
- PR #12 remains open, draft and unmerged. No production Worker, frontend or database deployment was performed.


## Provider outbound-request hardening — 2026-12-30
- Provider adapter HTTP requests now set `redirect: "error"` so a provider endpoint cannot silently redirect an authenticated request to another origin.
- Fixed the declared `Content-Length` digit validation in the bounded-response reader. Oversized declared responses are cancelled before body consumption when the runtime exposes a cancellable body.
- Expanded provider adapter tests to assert redirect rejection for every mocked provider request and to verify early cancellation of an oversized declared response.
- Exact-current-source local checks passed: `node --check integrations/src/provider-adapters.mjs` and `node integrations/scripts/test-provider-adapters.mjs`. Output: `Provider adapter tests passed.`
- This is a defensive client-side hardening improvement. It does not replace authenticated staging provider lifecycle tests or prove live provider behavior.

## OAuth outbound request hardening

- OAuth authorization-code exchange and refresh-token requests explicitly set `redirect: "error"`; credentials and authorization codes must never be forwarded through an HTTP redirect.
- Provider identity verification requests for Google, GitHub and Slack explicitly reject redirects while retaining bounded response reads.
- Google, GitHub and Slack token-revocation requests explicitly reject redirects. Revocation JSON responses are read through the shared 256 KiB streaming response limit.
- OAuth authorization-code exchange responses are read through the same 256 KiB streaming response limit; refresh and identity responses already use this bounded reader.
- Regression coverage asserts redirect rejection options for code exchange, refresh, identity verification and each revocation provider, and checks oversized code-exchange/revocation responses fail closed.
- These are local mocked/static regression checks. They do not replace live OAuth provider, staging, or production verification.
