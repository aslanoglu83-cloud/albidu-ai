import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const adapters = await readFile(new URL("../../integrations/src/provider-adapters.mjs", import.meta.url), "utf8");
const gateway = await readFile(new URL("../../integrations/src/integration-gateway.mjs", import.meta.url), "utf8");

const start = worker.indexOf("const integrationRequest");
const end = worker.indexOf("const history = normalizeHistory", start);
assert.ok(start >= 0 && end > start, "Connected-service chat router must exist before normal chat");
const route = worker.slice(start, end);

assert.match(route, /const integrationRoute/);
assert.match(route, /"drive"/);
assert.match(route, /"calendar"/);
assert.match(route, /"github"/);
assert.match(route, /isReadOnlyListIntent/);
assert.match(route, /"list_drive_files"/);
assert.match(route, /"list_calendar_events"/);
assert.match(route, /"list_public_repositories"/);
assert.match(route, /provider_id === providerId/);
assert.match(route, /item\.status === "connected"/);
assert.match(route, /action: "integrations\.invoke"/);
assert.match(route, /Güvenlik:\\*\\* Yalnızca okuma\/listeleme işlemi yapıldı/);
assert.doesNotMatch(route, /create_file|delete_file|send_email|calendar\.events\.write|workers\.deploy|run_workflow/);

assert.match(adapters, /list_drive_files/);
assert.match(adapters, /list_calendar_events/);
assert.match(adapters, /timeMin=/);
assert.match(adapters, /list_public_repositories/);
assert.match(gateway, /"list_drive_files":"drive\.files\.read"/);
assert.match(gateway, /"list_calendar_events":"calendar\.read"/);
assert.match(gateway, /list_public_repositories:"repo\.read\.public"/);

console.log("Drive, Calendar and GitHub read-only chat routing: 18 contract checks passed.");
