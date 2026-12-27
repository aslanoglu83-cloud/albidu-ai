import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/integrations-api.js", "utf8");
function mustMatch(pattern, message) { assert.match(worker, pattern, message); }
mustMatch(/integrations\.mcp\.manifests\.list/, "Approved MCP manifest listing endpoint is required.");
mustMatch(/status=eq\.approved/, "Only administrator-approved MCP manifests may be listed or granted.");
mustMatch(/integrations\.mcp\.grants\.list/, "User MCP grant listing endpoint is required.");
mustMatch(/user_id=eq\." \+[\s\S]{0,100}encodeURIComponent\(user\.id\)/, "MCP grants must be scoped to the authenticated user.");
mustMatch(/integrations\.mcp\.grants\.update/, "MCP grant/revoke endpoint is required.");
mustMatch(/body\.confirmed !== true/, "Granting a tool requires explicit user confirmation.");
mustMatch(/provider_id !== "custom-mcp" \|\| connection\.status !== "connected"/, "Only the user's active custom MCP connection may be used.");
mustMatch(/approvedTools\.some\(item =>[\s\S]{0,120}item\.name === toolName/, "Only administrator-approved tool names may be granted.");
mustMatch(/permissionId = "mcp:" \+ manifestId \+ ":" \+ toolName/, "Grant permission IDs must bind manifest and tool.");
mustMatch(/status: "revoked", revoked_at:/, "Revocation must be durable and timestamped.");
mustMatch(/mcp-grant:" \+ user\.id/, "MCP grant mutations must be rate limited per user.");
mustMatch(/action: grant \? "mcp\.tool\.grant" : "mcp\.tool\.revoke"/, "MCP grant changes must be audited.");
console.log("MCP Worker grant API contract tests passed.");
