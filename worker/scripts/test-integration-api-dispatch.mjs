import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");
const ui = readFileSync("integrations/ui.js", "utf8");

const integrationApi = readFileSync("worker/src/integrations-api.js", "utf8");
assert.match(integrationApi, /oauthConfigurationIssue\(item\.id,env,origin\)/);
assert.match(integrationApi, /status:configurationIssue\?"configuration_required":"connectable"/);
assert.match(integrationApi, /dropbox: "Dropbox"/);
// The verified owner must not be blocked by missing or exhausted AlBiDu app-level
// integration rate limits; the integration gateway still enforces provider access.
assert.match(integrationApi, /if \(!isAdmin && \(!rateLimiter \|\| typeof rateLimiter\.limit !== "function"\)\)/);
assert.match(integrationApi, /rateLimit: async \(\{ userId, providerId, toolName, scope \}\) => \{\s*if \(isAdmin\) return true;/);
assert.match(integrationApi, /api\.dropboxapi\.com\/2\/users\/get_current_account/);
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


const sourceContextValidation = worker.indexOf("if (body.sourceContext !== undefined && body.sourceContext !== null)");
const quotaReservation = worker.indexOf("const quotaError = await reserveQuestionQuota();", sourceContextValidation);
assert.ok(sourceContextValidation >= 0, "Worker must validate supplied source context.");
assert.ok(quotaReservation > sourceContextValidation,
  "Invalid caller-supplied source context must be rejected before reserving daily quota.");
const sourceContextEnd = worker.indexOf("const history = normalizeHistory(body.history);", sourceContextValidation);
assert.ok(sourceContextEnd > quotaReservation,
  "Quota reservation must occur after source context validation completes.");

console.log("Integration dispatch and quota reservation ordering: assertions passed.");
