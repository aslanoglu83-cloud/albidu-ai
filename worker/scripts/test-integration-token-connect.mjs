import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const api = readFileSync("worker/src/integrations-api.js", "utf8");
const catalog = readFileSync("integrations/src/catalog.mjs", "utf8");
assert.match(catalog, /oauth2_or_pat/);
assert.match(catalog, /oauth2_or_api_token/);
assert.match(api, /action === "integrations\.token\.connect"/);
assert.match(api, /\["supabase", "cloudflare"\]/);
assert.match(api, /token\.length < 20 \|\| token\.length > 4096/);
assert.match(api, /https:\/\/api\.supabase\.com\/v1\/projects/);
assert.match(api, /https:\/\/api\.cloudflare\.com\/client\/v4\/user\/tokens\/verify/);
assert.match(api, /encryptCredential\(\{[\s\S]*?plaintext: token/);
assert.match(api, /integration_credentials/);
assert.match(api, /token-connect:/);
assert.match(api, /INTEGRATION_TOKEN_VERIFY_FAILED/);
assert.match(api, /workersReadable \? \["accounts\.read", "workers\.read"\] : \["accounts\.read"\]/);

console.log("Secure provider token connection backend: 12 assertions passed.");
