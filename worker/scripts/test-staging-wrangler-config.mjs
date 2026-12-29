import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../../wrangler.staging.toml", import.meta.url), "utf8");

assert.match(config, /^name = "albidu-ai-staging-api"$/m, "staging worker name must be explicit");
assert.doesNotMatch(config, /^name = "albidu-ai-api"$/m, "production worker target is forbidden");
assert.match(config, /^account_id = "481122db2a9dbf02f62b1b7ce9391097"$/m);
assert.match(config, /^main = "worker\/src\/index.js"$/m);
assert.match(config, /^INTEGRATION_ENV = "staging"$/m);
assert.match(config, /^INTEGRATION_APP_URL = "http:\/\/localhost:5500\/"$/m);
assert.match(config, /^INTEGRATION_APP_ORIGIN = "http:\/\/localhost:5500"$/m);
assert.match(config, /^SUPABASE_URL = "https:\/\/zsjleevjjaruwtuavttq\.supabase\.co"$/m);
assert.match(config, /^INTEGRATION_OAUTH_REDIRECT_URI = "https:\/\/albidu-ai-staging-api\.aslanoglu83\.workers\.dev\/integrations\/oauth\/callback"$/m);
assert.match(config, /^\[ai\]\s*\n binding = "AI"$/m);
assert.match(config, /name = "CHAT_RATE_LIMITER"[\s\S]*?namespace_id = "2026122902"/);
assert.match(config, /name = "INTEGRATION_RATE_LIMITER"[\s\S]*?namespace_id = "2026122904"/);
assert.match(config, /crons = \["\* \* \* \* \*", "0 3 \* \* \*"\]/);
assert.doesNotMatch(config, /(CLIENT_SECRET|SERVICE_ROLE_KEY|ENCRYPTION_KEY|TAVILY_API_KEY)\s*=/i,
  "secret values must never be committed to the staging config");

console.log("Staging Wrangler target isolation: 14 assertions passed.");
