import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const api = readFileSync("worker/src/integrations-api.js", "utf8");
const index = readFileSync("worker/src/index.js", "utf8");
function mustMatch(source, pattern, message) { assert.match(source, pattern, message); }
mustMatch(api, /integrations\.mcp\.manifests\.review/, "Administrator MCP manifest review endpoint is required.");
mustMatch(api, /if \(isAdmin !== true\)[\s\S]{0,100}403/, "Manifest review must require server-derived administrator status.");
mustMatch(api, /MCP_ALLOWED_HOSTS/, "MCP review must use an explicit administrator-managed hostname allowlist.");
mustMatch(api, /validateMcpServerManifest\(body\.manifest, \{ allowedHosts \}\)/, "Untrusted MCP manifests must be validated before persistence.");
mustMatch(api, /uniqueTools\.some\(name => !validated\.tools\.some\(tool => tool\.name === name\)\)/, "Only manifest-declared tools may be approved.");
mustMatch(api, /requestedStatus === "approved" && !uniqueTools\.length/, "An approved manifest must include at least one approved tool.");
mustMatch(api, /status: requestedStatus,[\s\S]{0,250}approved_tools: approvedTools/, "Only explicitly selected tools may be persisted as approved.");
mustMatch(api, /reviewed_by: reviewedBy,[\s\S]{0,100}reviewed_at: reviewedAt/, "Review metadata must be persisted.");
mustMatch(api, /action: "mcp\.manifest\.review"/, "Administrator manifest review must be audited.");
mustMatch(index, /handleIntegrationsApi\([\s\S]{0,180}isAdmin/, "Worker must pass its server-derived administrator decision.");
console.log("MCP administrator manifest review contract tests passed.");
