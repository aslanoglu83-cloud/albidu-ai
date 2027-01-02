# AlBiDu AI — Production provider setup

This document lists the external account configuration that cannot be completed from repository code alone. Never paste client secrets, API keys, signing keys or service-role keys into ChatGPT, GitHub source files or issue comments. Add them only as Cloudflare Worker secrets.

## 1. Google Workspace OAuth

The application requests read-only scopes:

- openid, email, profile
- https://www.googleapis.com/auth/gmail.readonly
- https://www.googleapis.com/auth/drive.metadata.readonly
- https://www.googleapis.com/auth/calendar.events.readonly

Setup:

1. In Google Cloud Console, open the AlBiDu AI integration project.
2. Enable Gmail API, Google Drive API and Google Calendar API.
3. Configure the OAuth consent screen and add the scopes above.
4. Create an OAuth client of type **Web application**.
5. Add this exact authorized redirect URI:

   https://albidu-ai-api.aslanoglu83.workers.dev/integrations/oauth/callback

6. Store the client ID and client secret as Cloudflare Worker secrets:
   - GOOGLE_CLIENT_ID
   - GOOGLE_CLIENT_SECRET

Important: Gmail read-only is a restricted Google scope. For a public production application, Google may require OAuth app verification and a security assessment. A test-mode consent screen is not a completed public launch configuration.

## 2. Slack OAuth

The current integration uses read-only channel scopes:

- channels:read
- channels:history
- groups:history

Setup:

1. Create/open the AlBiDu AI Slack app in the Slack API dashboard.
2. Under **OAuth & Permissions**, add the exact redirect URI below.
3. Add the scopes above under the token scope section used by the app.
4. Install/reinstall the app in the intended workspace and complete any workspace-admin approval.
5. Store the client ID and client secret as Cloudflare Worker secrets:
   - SLACK_CLIENT_ID
   - SLACK_CLIENT_SECRET

## 3. Shared OAuth callback and encryption

All OAuth providers use this exact callback:

https://albidu-ai-api.aslanoglu83.workers.dev/integrations/oauth/callback

The Worker must also have:

- INTEGRATION_OAUTH_REDIRECT_URI set to that exact URL.
- INTEGRATION_ENCRYPTION_KEY configured as a base64-encoded 32-byte key.
- The INTEGRATION_RATE_LIMITER binding configured.

The admin readiness panel displays the exact missing client-secret names and callback URI. OAuth tools remain unavailable until provider credentials, encryption and rate limiting are all ready.

## 4. Prime / iyzico production payments

The code path includes checkout creation, server-side payment verification, idempotency, V3 webhook signature verification and a separate provider-side payment retrieval before Prime is granted.

Do not enable production payments until the merchant account is approved and all of these are configured:

- Cloudflare Worker secrets: IYZICO_API_KEY, IYZICO_SECRET_KEY.
- Worker variable: IYZICO_BASE_URL=https://api.iyzipay.com.
- Worker variable: IYZICO_ENABLED=true.
- Worker variable: IYZICO_WEBHOOK_V3_ENABLED=true only after the V3 webhook endpoint is registered and verified.
- SUPABASE_SERVICE_ROLE_KEY and the required production payment migrations/RLS policies.

Production endpoints:

- Checkout return: https://albidu-ai-api.aslanoglu83.workers.dev/payments/iyzico/callback
- V3 webhook: https://albidu-ai-api.aslanoglu83.workers.dev/payments/iyzico/webhook

A successful build is not proof of a successful live payment. Use an approved test merchant/account first, then verify a real transaction, webhook signature, idempotency and subscription lifecycle before enabling customer payments. Merchant onboarding and any required business/tax documents must be completed with iyzico; the application must not bypass them.

## 5. Code Studio custom domain

Worker-hosted public publishing is available on the workers.dev hostname. A custom domain requires:

- A domain owned/controlled by the project owner.
- The domain's DNS zone to be available in the relevant Cloudflare account.
- A Cloudflare Workers custom-domain binding and TLS provisioning.

No domain name or DNS credentials are stored in this repository. Do not point a domain or alter DNS until the owner supplies the exact domain and confirms the intended zone.

## 6. Native Android/iOS packages

The installable PWA is available. A native Android APK/AAB or iOS IPA is a separate release artifact and requires:

- Native wrapper/build pipeline and end-to-end authentication testing in the native runtime.
- Android signing key and Play Console setup for production distribution.
- Apple Developer account, signing certificates and App Store Connect setup for iOS distribution.

Do not treat the PWA as a signed native app or claim store readiness until those steps pass.

## 7. MCP and general automation

Live arbitrary MCP egress remains disabled until the network boundary has been independently reviewed and tested against DNS rebinding, private/reserved IPs, redirects, timeouts and response-size abuse. Do not bypass this gate to make an integration appear connected.
