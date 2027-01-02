import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const doc=readFileSync(new URL("../docs/PRODUCTION_PROVIDER_SETUP.md",import.meta.url),"utf8");
for(const value of [
 "GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","SLACK_CLIENT_ID","SLACK_CLIENT_SECRET",
 "INTEGRATION_OAUTH_REDIRECT_URI","INTEGRATION_ENCRYPTION_KEY","INTEGRATION_RATE_LIMITER",
 "IYZICO_API_KEY","IYZICO_SECRET_KEY","IYZICO_WEBHOOK_V3_ENABLED=true",
 "https://albidu-ai-api.aslanoglu83.workers.dev/integrations/oauth/callback",
 "https://albidu-ai-api.aslanoglu83.workers.dev/payments/iyzico/webhook",
 "DNS zone","Android APK/AAB","iOS IPA","DNS rebinding"
]) assert.ok(doc.includes(value),"missing production setup detail: "+value);
assert.match(doc,/Never paste client secrets/);
console.log("PRODUCTION_PROVIDER_SETUP_DOCS_PASSED");
