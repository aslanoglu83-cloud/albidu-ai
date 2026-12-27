import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ui=readFileSync("integrations/ui.js","utf8");
assert.match(ui,/async function renderMcpPermissions/,"MCP permission UI renderer is required.");
assert.match(ui,/integrations\.mcp\.manifests\.list/,"UI must load administrator-approved MCP manifests.");
assert.match(ui,/integrations\.mcp\.grants\.list/,"UI must load grants for the current user and connection.");
assert.match(ui,/integrations\.mcp\.grants\.update/,"UI must persist grant and revoke operations.");
assert.match(ui,/if \(enable && !confirm\(/,"Granting an MCP tool must require a separate confirmation.");
assert.match(ui,/confirmed: enable/,"Explicit confirmation must be sent to the Worker.");
assert.match(ui,/toggle\.checked = !enable/,"A failed grant/revoke request must restore the previous UI state.");
assert.match(ui,/const orphanedGrants = grants\.filter/,"Stale grants must remain visible after an administrator withdraws approval.");
assert.match(ui,/grant: false,[\s\S]*?confirmed: false/,"Stale MCP grants must have a revoke-only cleanup path.");
assert.match(ui,/eski MCP izni temizlendi/,"The UI must report successful stale-grant cleanup.");
assert.match(ui,/connection\.provider_id === "custom-mcp" && connection\.status === "connected"/,"Only active custom MCP connections may expose tool grants.");
console.log("MCP permission UI contract tests passed.");

assert.match(ui,/function renderMcpAdminReview/,"An administrator MCP manifest review UI is required.");
assert.match(ui,/integrations\.mcp\.manifests\.review/,"The admin UI must call the server-side review endpoint.");
assert.match(ui,/Seçili araçları onayla/,"The admin UI must allow selecting individual tools for approval.");
assert.match(ui,/Yönetici yetkisi doğrulanan hesaplarda/i,"The UI must explain that server-side admin authorization is authoritative.");
assert.match(ui,/status, approvedTools/,"The review decision and selected tool list must be submitted together.");

assert.match(ui,/integrations\.admin\.status/,"The UI must fetch server-verified administrator status.");
assert.match(ui,/adminStatus\.isAdmin === true/,"The admin review editor must render only for server-verified administrators.");
assert.match(ui,/do not expose the admin editor on status failure/,"Admin editor must remain hidden if role verification fails.");
