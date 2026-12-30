# AlBiDu AI — Canonical staging verification status
**As of:** 2026-12-30  
**Scope:** PR #12 feature branch and isolated staging environment only.

This file is the authoritative current snapshot. Older dated entries in `SECURITY-REVIEW.md`, `README.md`, and the PR description are historical records. Where their commit IDs, test counts, or Worker versions differ from this snapshot, use this file for the current state; do not rewrite historical results as if they were current.

## Source and CI identity
- Repository: `aslanoglu83-cloud/albidu-ai`.
- PR: [#12 — Add isolated integration platform foundation](https://github.com/aslanoglu83-cloud/albidu-ai/pull/12).
- Verified PR head at this checkpoint: `b4b92e7a55fd3be49261a0732d13eea5219a5c91`.
- PR state at the last metadata check: open, draft, unmerged; base branch `main`.
- Exact-head GitHub Actions runs:
  - Quality Checks: run `52706412678` — completed, success.
  - Reminder/task validation: run `52706412618` — completed, success.
- Local non-destructive integration/MCP suite: 16 of 16 scripts passed in the recorded validation pass. The staging RLS harness had also passed in a separate earlier staging run; do not count it as part of the 16 local scripts.

## Staging Worker
- Target: `albidu-ai-staging-api` at `https://albidu-ai-staging-api.aslanoglu83.workers.dev`.
- Latest recorded staging deployment version in the project execution record: `b861912f-279d-49d7-895d-2e996dc9be31` (100% traffic).
- Recorded smoke results: `GET /health` 200, `HEAD /health` 200, `OPTIONS` 204, anonymous root `POST` 401. These prove liveness and unauthenticated access control only; they do not prove authenticated provider invocation.
- No production Worker, frontend, or database deployment is included in this work.

## OAuth and provider lifecycle
- GitHub: one account has completed staging consent, token exchange and identity verification. A prior public-repository result was observed, but the authenticated stored-token invocation and UI result-rendering test must be repeated against the latest staging Worker.
- OAuth negative-path callbacks: provider denial, malformed callback and unknown state were observed to fail closed (302 callback redirects with the expected error reasons); no connection was created by those negative-path tests.
- OAuth replay: the SQL consume-RPC static contract is verified and requires an unconsumed, unexpired state hash. A live staging replay test has **not** been completed. The proposed synthetic-user/admin-RPC fixture operation was blocked by the tool safety boundary; no fixture was created and no mutation occurred. Do not bypass that boundary or claim replay protection has passed end-to-end.
- Token refresh, refresh-token rotation under concurrency, disconnect and provider-side revocation: live lifecycle verification remains pending. A local disconnect result must not be described as confirmed provider-side revocation unless the provider confirms it.
- Google: staging OAuth client configuration exists, but consent, token exchange and identity verification have not been completed.
- Slack: no staging Slack OAuth client credentials are configured; live connection testing cannot begin until a dedicated Slack app/client is provisioned.
- Firecrawl and arbitrary MCP invocation remain deliberately disabled pending independently reviewed DNS/IP-pinned egress and SSRF controls.

## Data isolation, legal and release gates
- The separate staging Supabase RLS harness passed earlier for two-user connection/grant isolation, denied client mutations, credential/OAuth/lock secrecy, audit protection and service-role access.
- Four integration/MCP migrations were applied and verified in the dedicated staging project. Production migration history and schema still require independent reconciliation; do not run bulk production migration commands.
- Legal pages (KVKK notice, privacy, terms and cookies) are drafts, marked `noindex,nofollow`; they are not approved final legal terms. Google OAuth Privacy Policy and Terms URLs remain unset.
- Data retention/deletion schedule, international transfer assessment, provider/region inventory, cookie inventory, end-to-end deletion/revocation and legal review remain release gates.
- PR #12 must remain open and draft until all applicable live staging, security, legal and release gates are independently satisfied.

## Safety boundary
No production merge, production deployment, production SQL, production OAuth credentials, key rotation, or revocation/disconnection of the currently connected GitHub account is authorized by this staging verification. Keep all further tests isolated to staging and use only explicitly authorized test identities. Never expose secret values in commands, logs, source control or chat.
