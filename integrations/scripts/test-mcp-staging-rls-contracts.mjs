import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rls=readFileSync("integrations/scripts/test-staging-rls.mjs","utf8");
const guide=readFileSync("integrations/STAGING-SETUP.md","utf8");
for (const table of ["integration_mcp_manifests","integration_mcp_user_grants"]) {
  assert.ok(rls.includes(table), "Staging RLS harness must cover " + table + ".");
}
assert.match(rls,/crossUserMcpGrant[\s\S]*?deepEqual\(crossUserMcpGrant\.data, \[\]/,"MCP grants must be isolated between two users.");
assert.match(rls,/forgedMcpGrant[\s\S]*?expectDenied\(forgedMcpGrant/,"Clients must not insert MCP grants.");
assert.match(rls,/forgedMcpGrantUpdate[\s\S]*?expectDenied\(forgedMcpGrantUpdate/,"Clients must not mutate MCP grants.");
assert.match(rls,/forgedManifest[\s\S]*?expectDenied\(forgedManifest/,"Clients must not create administrator MCP manifests.");
assert.match(rls,/if \(mcpConnectionId\)[\s\S]*?integration_mcp_user_grants[\s\S]*?integration_connections/,"Staging MCP fixtures must be cleaned up.");
for (const migration of [
 "20261228_integration_platform.sql",
 "20261229_integration_mcp_security.sql",
 "20261230_integration_mcp_atomic_mutations.sql",
 "20261231_integration_mcp_connection_registration.sql"
]) assert.ok(guide.includes(migration), "Staging guide must list " + migration + ".");
assert.match(guide,/all three migrations listed above must first be applied to staging in order/i);
console.log("MCP staging RLS coverage contracts passed.");
