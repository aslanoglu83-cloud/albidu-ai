# Staging setup for Google, GitHub and Slack

This is a staging-only setup guide. Do not use production accounts, secrets, database or Worker until the security gate has passed and separate approval is given.

## Fixed callback and app URLs
- OAuth callback: `https://albidu-ai-staging-api.aslanoglu83.workers.dev/integrations/oauth/callback`
- Local staging app return URL: `http://localhost:5500/` (allowed only when `INTEGRATION_ENV=staging`)

Do NOT register the production Worker callback for staging. The callback must use the exact staging Worker origin and path. The staging Worker permits the localhost app origin only when explicitly marked as staging.

## Provider OAuth applications

### Google
Create a Web application OAuth client in the Google Cloud project.
- Authorized redirect URI: the exact callback URL above.
- Request only the read-only scopes encoded by the Worker: OpenID identity, Gmail readonly, Drive metadata readonly and Calendar events readonly.
- Configure offline access; refresh tokens are stored only after encryption.
- Complete Google's consent-screen and test-user requirements in staging.

### GitHub
Create an OAuth App with the exact callback URL above.
- Request only `read:user` and `user:email`.
- Do NOT add `public_repo`, `repo`, `repo:status` or any write scope.
- This initial OAuth connection supports identity verification and public repository API data only.
- Private repositories require a separately reviewed GitHub App with fine-grained read-only installation permissions.

### Slack
Create a Slack app and enable OAuth v2.
- Redirect URL: the exact callback URL above.
- The initial scopes are read-only: `channels:read`, `channels:history`, `groups:history`. Workspace identity is checked with `auth.test`; `users:read` is not requested.
- Test workspace membership and private-channel visibility explicitly.

## Cloudflare Worker staging secrets and variables
Set these only on a separate staging Worker:
- Secret `SUPABASE_SERVICE_ROLE_KEY`: staging Supabase service-role key.
- Secret `INTEGRATION_ENCRYPTION_KEY`: generate 32 random bytes and base64-encode them (for example, `openssl rand -base64 32`). Never paste the value into chat, GitHub, frontend code or logs.
- Secret `GOOGLE_CLIENT_SECRET`.
- Secret `GITHUB_CLIENT_SECRET`.
- Secret `SLACK_CLIENT_SECRET`.
- Variable `GOOGLE_CLIENT_ID`.
- Variable `GITHUB_CLIENT_ID`.
- Variable `SLACK_CLIENT_ID`.
- Variable `INTEGRATION_OAUTH_REDIRECT_URI`: exact callback URL above.
- Variable `INTEGRATION_APP_URL`: `http://localhost:5500/`.
- Variable `INTEGRATION_APP_ORIGIN`: `http://localhost:5500`.
- Variable `INTEGRATION_ENV`: `staging`.
- Binding `CHAT_RATE_LIMITER`: dedicated chat rate-limit binding.
- Binding `INTEGRATION_RATE_LIMITER`: dedicated integration rate-limit binding. Without it, integration tool invocation intentionally returns 503.

Keep the existing Supabase URL and publishable key scoped to the staging project. Never copy production service-role credentials into staging.

## Staging database and test order

### Completed in the dedicated staging environment
1. Created and used the separate staging Supabase project `albidu-ai-staging` (`zsjleevjjaruwtuavttq`).
2. Applied and verified these four migrations in chronological order to staging only:
   - `supabase/migrations/20261228_integration_platform.sql`
   - `supabase/migrations/20261229_integration_mcp_security.sql`
   - `supabase/migrations/20261230_integration_mcp_atomic_mutations.sql`
   - `supabase/migrations/20261231_integration_mcp_connection_registration.sql`
3. Ran `node integrations/scripts/test-staging-rls.mjs` successfully. The harness verified two-user connection/grant isolation, approved-manifest visibility, denied client mutations, credential/OAuth/lock secrecy, audit protection and service-role access. Temporary test fixtures are cleaned up by the harness.

For a newly created staging project, all four migrations listed above must first be applied to staging in order. This project's migration sequence is already complete and verified.

### Remaining pre-release verification
4. Run and retain the current-head GitHub Actions Quality Checks and all integration tests after every code change.
5. Test OAuth state mismatch, expiry, replay and provider denial with dedicated staging OAuth applications.
6. Connect a dedicated test account for each provider and verify the identity health check.
7. After a verified staging Worker deployment, use the Eklentiler GitHub action `Herkese açık depoları görüntüle` and confirm only the connected account's public repositories are returned.
8. Test token expiry/refresh, revoked connections, rate limits, provider outages and audit redaction.
9. Verify no token, verifier, authorization code, MCP session identifier or private provider payload enters browser storage, frontend responses or logs.
10. Record all remaining results in `integrations/SECURITY-REVIEW.md`.

The successful staging migration and RLS checks do not constitute approval to alter production, provision production secrets, merge the PR or deploy.

One GitHub account is connected to staging solely to verify OAuth authorization, token exchange and provider identity. This does not authorize connecting additional personal accounts; do not connect further accounts until all applicable staging tests pass. The RLS harness passing alone is not sufficient.

Do not merge, apply production SQL or deploy production Worker/frontend as part of this staging exercise.
## Two-user RLS test harness

The repository includes `integrations/scripts/test-staging-rls.mjs`. It creates two temporary confirmed test users and one temporary connection in the configured project, verifies user isolation and denied client mutations/secret reads, then deletes the fixtures in a `finally` cleanup block. It also checks that User B cannot read User A's MCP connection or tool grant.

The script explicitly blocks the production AlBiDu Supabase project and requires `STAGING_ALLOW_DESTRUCTIVE_TESTS=YES`. Run it only against a dedicated staging project.

Windows PowerShell example (set the values locally; never paste the service-role key into chat or commit it):

```powershell
$env:STAGING_SUPABASE_URL = "https://YOUR-STAGING-PROJECT.supabase.co"
$env:STAGING_SUPABASE_ANON_KEY = "YOUR-STAGING-ANON-KEY"
$env:STAGING_SUPABASE_SERVICE_ROLE_KEY = "YOUR-STAGING-SERVICE-ROLE-KEY"
$env:STAGING_ALLOW_DESTRUCTIVE_TESTS = "YES"
node integrations/scripts/test-staging-rls.mjs
```

The harness is not run by ordinary pull-request CI because it requires real staging credentials and creates temporary test accounts. Its JavaScript syntax is checked in CI. All four migrations listed above have been applied and verified in the dedicated staging project. The two-user RLS harness has passed there. The staging project must not contain production user data.

## Local staging frontend

The feature branch supports an isolated local frontend configuration without changing production defaults:
1. Check out the feature branch locally.
2. Copy `integrations/staging-config.example.js` to `integrations/staging-config.js`.
3. Put only the staging Supabase URL, staging publishable/anon key and staging Worker URL in that local file. Never put service-role keys, OAuth client secrets or encryption keys in browser code.
4. In your local copy of `index.html`, add `<script src="integrations/staging-config.js"></script>` immediately before the main inline script that defines the Supabase and Worker configuration constants.
5. Serve that local copy at `http://localhost:5500`. The staging Worker CORS and callback redirect allow this exact origin only when `INTEGRATION_ENV=staging`.
6. The local staging config is listed in `.gitignore`; do not force-add it or commit it.

This local frontend must authenticate against the staging Supabase project and call the staging Worker. Do not use the production Pages frontend for staging OAuth tests.
## Observed staging Cron configuration

The staging Worker currently has both an every-minute trigger and a daily 03:00 trigger. Both call the same `scheduled` handler, which invokes `public.albidu_process_due_tasks()`. That function uses `FOR UPDATE SKIP LOCKED` and a unique `(task_id, scheduled_for)` conflict guard, so concurrent duplicate execution should not create duplicate notifications. The daily trigger appears redundant beside the every-minute schedule; confirm its intended purpose before removing it from Cloudflare settings.
## Google Workspace OAuth staging status

The Google OAuth web client is configured for the local staging app origin `http://localhost:5500` and the staging Worker callback `https://albidu-ai-staging-api.aslanoglu83.workers.dev/integrations/oauth/callback`. The staging Worker has `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` entries, but their encrypted values cannot be compared in the dashboard; the Google consent/token-exchange flow has not yet been completed. The OAuth audience remains in Testing with the intended test user. Gmail and Drive scopes are marked restricted by Google; complete Google verification and any required security assessment before public production release. Do not start Google Cloud billing or the free-trial activation to perform this test.
## Google OAuth production publication gate

The Google OAuth consent screen currently has no public Privacy Policy URL or Terms of Service URL configured, and the repository does not contain published privacy/terms pages. This is acceptable only for the current restricted staging test; before publishing the OAuth app or requesting production verification for Gmail/Drive restricted scopes, publish accurate policy pages, add their URLs to Google OAuth branding, and ensure they describe Google data access, purpose, retention, deletion, sharing and user controls. Do not invent legal URLs or claim policy pages exist.
## Production promotion checklist (not authorized by this staging exercise)

- Create separate production OAuth clients for each provider; never reuse staging client secrets.
- Set `INTEGRATION_APP_URL` and `INTEGRATION_APP_ORIGIN` to the published AlBiDu Pages origin, not `localhost:5500`.
- Set `INTEGRATION_OAUTH_REDIRECT_URI` to the production Worker callback and register that exact URI in each provider console.
- Use separate production `INTEGRATION_ENCRYPTION_KEY`, provider secrets, Supabase project credentials and rate-limit bindings.
- Complete Google Privacy Policy/Terms publication and restricted-scope verification before public OAuth release.
- Verify server-managed admin role, RLS, token refresh/revocation, provider invocation, audit persistence and two-user isolation in production-like staging before any production migration or deployment.
## Deployment safety finding

The repository root `wrangler.toml` names the production Worker `albidu-ai-api`. The separate `wrangler.staging.toml` explicitly targets `albidu-ai-staging-api`, pins the Cloudflare account, preserves the dashboard-confirmed AI/rate-limiter bindings and Cron triggers, and enables Worker observability logs. Use only `wrangler deploy --config wrangler.staging.toml`; never deploy from the repository root. The config contains no secret values. The CI contract test and Wrangler dry-run passed. The staging Worker was deployed successfully; current deployed version `efc2e9ee-1b9d-4c84-a266-062f07654b64`. Smoke checks returned GET 405, OPTIONS 204, and unauthenticated POST 401 as expected. No production Worker was deployed.
## Automatic deployment status

The repository's `.github/workflows/deploy-worker.yml` is `workflow_dispatch` only and targets the root `wrangler.toml`, which names the production Worker. Deployment is additionally gated by the `CLOUDFLARE_DEPLOY_ENABLED` Actions variable. There is no verified staging deployment workflow/configuration yet. The documented production Worker source has historically not been confirmed as an exact copy of the live Worker; do not enable or dispatch the production workflow as part of this staging task.
## Current provider readiness snapshot

- **GitHub:** one staging account is connected successfully after rotating the staging Client Secret. The public-repository listing adapter and Eklentiler action are deployed to the staging Worker; live authenticated invocation and result rendering still need an end-to-end check.
- **Google Workspace:** OAuth web client, test user, callback and Worker secret entries are configured. Consent, token exchange and profile verification have not yet been tested.
- **Slack:** no Slack OAuth client credentials are present on the staging Worker; the account cannot be connected until the Slack app is created/configured.
- **Dropbox:** metadata-only adapter and minimal scopes are defined in code, but no Dropbox OAuth client is configured and no account is connected.
- **Supabase and Cloudflare:** read-only metadata adapters are implemented; their provider API credentials are not configured.
- **Firecrawl:** deliberately disabled pending SSRF/egress security validation.
- **PubMed:** public NCBI search/fetch adapter is available without an account connection.
### Google Workspace live consent test (pending)

1. Keep the local staging app running at `http://localhost:5500/`; the current Worker return URL is intentionally local.
2. Sign in to the AlBiDu staging app with the authorized test account.
3. Open Eklentiler → Google Workspace → Hesabı bağla.
4. Select the configured Google OAuth test user and review the read-only Gmail, Drive metadata and Calendar scopes. If Google shows its unverified-app warning while the app is in Testing, proceed only with the configured test user.
5. Confirm the callback returns to localhost and the connection state becomes `connected`.
6. Verify the identity/profile check and granted scopes; do not test message sending, file content access or calendar writes because those capabilities are not exposed.
## Admin task-limit staging verification

The additive migration `supabase/migrations/20261231143000_admin_role_task_limit.sql` was executed directly against the dedicated staging project `zsjleevjjaruwtuavttq` using the explicit SQL-file execution command (not `db push`). The `supabase/tests/verify_task_limits.sql` test completed with exit code 0. Pre-checks found one admin account, one standard account and zero active tasks; a post-check found zero leftover `ALBIDU_LIMIT_TEST_` rows. This verifies the admin unlimited path, standard-user three-task limit, and capacity reopening after completion/cancellation. The Supabase CLI migration-history listing does not align the repository's date-based local migration filenames with the remote timestamp-based history entries. Do not run a bulk `supabase db push` to reconcile this; investigate migration-history mapping separately. No production SQL was applied.
