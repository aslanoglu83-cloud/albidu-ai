import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");
const ui = readFileSync("integrations/ui.js", "utf8");

const integrationApi = readFileSync("worker/src/integrations-api.js", "utf8");
assert.match(integrationApi, /OAUTH_PROVIDERS_ALLOWED\.has\(item\.id\)/);
assert.doesNotMatch(integrationApi, /\["oauth2",\s*"oauth2_or_app",\s*"oauth2_or_pat"/);

const dispatch = worker.indexOf('if (String(body.action || "").startsWith("integrations."))');
const messageValidation = worker.indexOf('if (!message || message.length > MAX_MESSAGE_LENGTH)');
assert.ok(dispatch >= 0, "Worker must dispatch integration actions.");
assert.ok(messageValidation > dispatch, "Integration actions must be dispatched before chat message validation.");
assert.ok(worker.slice(dispatch, messageValidation).includes("handleIntegrationsApi("),
  "Integration dispatch must call the dedicated integration API handler.");

assert.match(ui, /body:\s*JSON\.stringify\(\{\s*action,\s*\.\.\.extra\s*\}\)/);
assert.match(ui, /api\("integrations\.connections\.list"\)/);
assert.match(ui, /api\("integrations\.catalog"\)/);

console.log("Integration API dispatch before chat validation: 6 assertions passed.");
