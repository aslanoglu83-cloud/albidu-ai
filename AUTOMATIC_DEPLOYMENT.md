# AlBiDu AI - Automatic deployment setup

## GitHub Actions checks

Every push to `main` and every pull request runs:
- HTML5 document check
- duplicate HTML id check
- inline JavaScript syntax check

Workflow: `.github/workflows/quality.yml`

## Cloudflare Worker deployment

The Worker deployment workflow is intentionally gated. It will validate and deploy only after the current production Worker source is committed at:

`worker/src/index.js`

Configuration: `wrangler.toml`

Workflow: `.github/workflows/deploy-worker.yml`

Before enabling deployment, add these repository Actions secrets:
- `CLOUDFLARE_API_TOKEN` - token with Cloudflare Workers Scripts edit permission for the target account.
- `CLOUDFLARE_ACCOUNT_ID` - Cloudflare account ID.

Then add this repository Actions variable:
- `CLOUDFLARE_DEPLOY_ENABLED` = `true`

Keep application secrets such as Supabase and Tavily keys in the Cloudflare Worker secret/environment settings. Never commit secret values to this repository.

## Safety boundary

The repository contains `worker/src/index.js`, but its exact equivalence to the active production Worker script in Cloudflare has not yet been verified. Do not enable or dispatch deployment until the live Cloudflare script has been compared with this file, differences have been reviewed, and the production source baseline has been explicitly approved. Do not replace the active Worker with an older archived copy: that could downgrade the live service.

This pipeline deploys committed code. The separate AI coding agent that proposes code changes, opens pull requests, and waits for approval is a later stage; it is not enabled by these workflows alone.
