import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const worker=readFileSync("worker/src/integrations-api.js","utf8");
function mustMatch(pattern,message){assert.match(worker,pattern,message);}
mustMatch(/integrations\.mcp\.manifests\.list/,"Approved MCP manifest listing endpoint is required.");
mustMatch(/status=eq\.approved/,"Only administrator-approved MCP manifests may be listed or granted.");
mustMatch(/integrations\.mcp\.grants\.list/,"User MCP grant listing endpoint is required.");
mustMatch(/integrations\.mcp\.grants\.update/,"MCP grant/revoke endpoint is required.");
mustMatch(/body\.confirmed !== true/,"Granting a tool requires explicit user confirmation.");
mustMatch(/typeof body\.grant !== "boolean"/,"Grant and revoke requests must explicitly declare a boolean action.");
mustMatch(/approvedTools\.some\(item =>[\s\S]{0,120}item\.name === toolName/,"Only administrator-approved tool names may be granted.");
mustMatch(/permissionId = "mcp:" \+ manifestId \+ ":" \+ toolName/,"Grant permission IDs must bind manifest and tool.");
mustMatch(/mcp-grant:" \+ user\.id/,"MCP grant mutations must be rate limited per user.");
mustMatch(/rpc\/set_integration_mcp_user_grant/,"Grant and revoke must use the atomic database RPC.");
mustMatch(/rpc\/review_integration_mcp_manifest/,"Manifest review must use the atomic database RPC.");
assert.doesNotMatch(worker,/integration_mcp_user_grants\?on_conflict=/,"Worker must not mutate MCP grants outside the atomic RPC.");
assert.doesNotMatch(worker,/integration_mcp_manifests\?on_conflict=manifest_id/,"Worker must not mutate MCP manifests outside the atomic RPC.");
console.log("MCP Worker API atomic mutation contracts passed.");

mustMatch(/integrations\.admin\.status/,"The Worker must expose a server-verified administrator status for UI gating.");
mustMatch(/isAdmin === true/,"Administrator status must be derived from the authenticated server-side role.");

mustMatch(/integrations\.mcp\.connections\.create/,"MCP connection registration endpoint is required.");
mustMatch(/status=eq\.approved/,"MCP registration must load only approved manifests.");
mustMatch(/MCP_ALLOWED_HOSTS/,"MCP registration must recheck the current host allowlist.");
mustMatch(/rpc\/create_integration_mcp_connection/,"MCP connection registration must use the atomic audited RPC.");
mustMatch(/status: "pending"/,"New MCP connections must remain pending until network security is verified.");
mustMatch(/connection\.provider_id !== "custom-mcp"[\s\S]{0,120}grant && \(connection\.status !== "connected" \|\| connection\.manifest_id !== manifestId\)/,"New grants require an active custom MCP connection bound to the selected manifest.");
mustMatch(/integration_connections\?select=id,provider_id,status,manifest_id/,"Grant update must load manifest_id before checking the connection-to-manifest binding.");

mustMatch(/createMcpInvocationGateway/, "Worker must wire MCP tool invocation to the dedicated authorization gateway.");
mustMatch(/integrations\.mcp\.invoke/, "Dedicated MCP invocation endpoint is required.");
mustMatch(/createCloudflareMcpGuardedFetch/, "MCP invocation must use the Cloudflare guarded egress implementation.");
mustMatch(/integration_mcp_user_grants\?select=user_id,connection_id,permission_id,status/, "MCP invocation must load the authenticated user's explicit tool grant.");
mustMatch(/mcp-invoke:/, "MCP tool invocation must be rate limited by user, connection, manifest and tool.");
