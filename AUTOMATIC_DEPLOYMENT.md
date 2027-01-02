# AlBiDu AI — deployment, security and recovery

This document describes the workflows currently present in the repository. It distinguishes automated staging from the deliberately gated production release.

## Continuous validation

- `.github/workflows/quality.yml`: frontend structure, duplicate IDs and inline JavaScript checks on pushes and pull requests.
- `.github/workflows/codeql.yml`: CodeQL JavaScript/TypeScript security analysis on pushes, pull requests, weekly schedule and manual dispatch.
- `.github/dependabot.yml`: weekly GitHub Actions dependency update pull requests. Major updates remain separate for compatibility review.
- `.github/workflows/production-health-check.yml`: scheduled production checks every five minutes, including Pages, localization/PWA assets, public guide routes, Worker liveness/readiness and a public-route negative test.
- `.github/workflows/staging-health-check.yml`: scheduled staging Worker liveness/readiness checks every 15 minutes.

A passing health check proves that the checked endpoints and dependencies responded as expected at that time. It is not proof that every application feature or answer is correct.

## Staging deployment

Workflow: `.github/workflows/deploy-staging.yml`

A push to `main` that changes `worker/**`, `wrangler.staging.toml`, `scripts/**` or the staging workflow triggers:
1. Frontend/Worker syntax validation.
2. RAG core, chat, document-management, API-contract, evaluation-dataset, Worker-health and admin-readiness regression tests.
3. Wrangler staging dry-run.
4. Deployment to the dedicated `albidu-ai-staging-api` Worker.
5. Live `/health` and `/ready` checks.
6. Automatic rollback to the previous Worker version if post-deployment verification fails.

The workflow intentionally blocks a push that changes D1 migration files. Review and apply migrations to staging separately, verify the migration history/schema, then deploy compatible Worker code. Never let an ordinary code push silently migrate production data.

Staging uses `wrangler.staging.toml`, the dedicated `albidu-ai-staging-db` database and the `albidu-rag-staging` Vectorize index. The RAG feature flags remain false until the complete staging acceptance gate passes.

## Production release

Workflow: `.github/workflows/deploy-worker.yml`

Production deployment is manual and requires the explicit `confirm_production=true` input. Before deployment it runs the critical regression suite and a Wrangler dry-run. After deployment it checks production Worker health and automatically requests rollback if the health check fails.

Production RAG must remain disabled until a separate production Vectorize index, reviewed production migration, authenticated end-to-end tests, tenant-isolation checks and the labelled retrieval/citation benchmark have passed. Staging success alone does not authorize enabling production RAG.

## AI-assisted maintenance

Workflow: `.github/workflows/ai-maintenance.yml`

This workflow is manual and disabled unless the repository variable `AI_MAINTENANCE_ENABLED=true` is set. It requires `OPENAI_API_KEY`, so running it may incur metered API charges. To respect the project's no-unplanned-spend constraint, it is not enabled or scheduled automatically.

When explicitly enabled, the agent may propose a narrowly scoped patch and open a pull request. It does not merge, push directly to `main`, change production settings or deploy. Human review and normal CI remain mandatory.

## Secrets and local files

- Keep application credentials in Cloudflare Worker secrets or the relevant provider's secret store.
- Never commit API keys, access tokens, passwords, service-role keys or local `.env` files.
- Local Wrangler state is ignored by `.gitignore`.
- Never paste secrets into chat or issue comments.

## Operational acceptance

A workflow being green is evidence only for the checks it actually ran. Release acceptance must also include:
- Real authenticated user upload, retrieval, re-index and deletion flows.
- Two-user tenant isolation tests against staging.
- Live retrieval measurements on the labelled question set, not merely validation that the JSON dataset exists.
- Evidence that each material answer claim is supported by its cited passage; citation syntax checks alone are insufficient.
- Backup/restore and rollback drills, dependency/security review, privacy/retention review, latency and cost measurements.

Record failures, fixes, test evidence and unresolved limitations. Do not claim zero defects or production readiness from a green CI badge alone.
