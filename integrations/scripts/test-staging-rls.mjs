import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

const supabaseUrl = process.env.STAGING_SUPABASE_URL || "";
const anonKey = process.env.STAGING_SUPABASE_ANON_KEY || "";
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || "";

if (process.env.STAGING_ALLOW_DESTRUCTIVE_TESTS !== "YES") {
  throw new Error("Set STAGING_ALLOW_DESTRUCTIVE_TESTS=YES only for a dedicated staging project.");
}
if (!supabaseUrl || !anonKey || !serviceKey) {
  throw new Error("Staging Supabase URL, anon key and service-role key are required.");
}

const base = new URL(supabaseUrl);
if (base.protocol !== "https:" || !base.hostname.endsWith(".supabase.co")) {
  throw new Error("Only an HTTPS Supabase project URL is accepted.");
}
if (base.hostname.startsWith("hkblgqjvrhiwhaszdgkl.")) {
  throw new Error("Production AlBiDu Supabase project is explicitly blocked.");
}

const root = base.toString().replace(/\/$/, "");
async function request(path, { method = "GET", body, token, apiKey = serviceKey, prefer } = {}) {
  const headers = {
    apikey: apiKey,
    ...(token ? { Authorization: "Bearer " + token } : { Authorization: "Bearer " + serviceKey }),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(prefer ? { Prefer: prefer } : {})
  };
  const response = await fetch(root + path, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch {}
  return { status: response.status, ok: response.ok, data };
}

function expectDenied(result, label) {
  assert.ok([401, 403].includes(result.status), label + " must be denied; received HTTP " + result.status);
}

async function createTestUser(label, suffix, cleanupIds) {
  const email = "albidu-staging-" + suffix + "-" + label + "@example.com";
  const password = randomBytes(36).toString("base64url") + "Aa1!";
  const created = await request("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password, email_confirm: true }
  });
  if (!created.ok) throw new Error("Could not create temporary staging test user (HTTP " + created.status + ").");
  const userId = created.data?.id || created.data?.user?.id;
  if (!userId) throw new Error("Temporary staging user response omitted the user ID.");
  cleanupIds.push(userId);
  const signedIn = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    token: anonKey,
    apiKey: anonKey,
    body: { email, password }
  });
  if (!signedIn.ok || !signedIn.data?.access_token) {
    throw new Error("Could not obtain a temporary staging user session (HTTP " + signedIn.status + ").");
  }
  return { id: userId, accessToken: signedIn.data.access_token };
}

const suffix = randomUUID();
const createdUsers = [];
let connectionId = null;
let mcpConnectionId = null;
const manifestIds = [];

try {
  const userA = await createTestUser("a", suffix, createdUsers);
  const userB = await createTestUser("b", suffix, createdUsers);

  const createdConnection = await request("/rest/v1/integration_connections?select=id", {
    method: "POST",
    body: {
      user_id: userA.id,
      provider_id: "github",
      display_name: "AlBiDu staging RLS test",
      status: "connected",
      granted_permissions: ["repo.read.public"],
      provider_scopes: ["read:user"],
      provider_account_ref: "staging-test-" + suffix,
      connected_at: new Date().toISOString()
    },
    prefer: "return=representation"
  });
  if (!createdConnection.ok || !Array.isArray(createdConnection.data) || !createdConnection.data[0]?.id) {
    throw new Error("Could not create staging-only RLS fixture (HTTP " + createdConnection.status + ").");
  }
  connectionId = createdConnection.data[0].id;

  const manifestId = "staging-" + suffix;
  manifestIds.push(manifestId);
  const approvedManifest = await request("/rest/v1/integration_mcp_manifests", {
    method: "POST",
    body: {
      manifest_id: manifestId,
      display_name: "Staging MCP RLS test",
      endpoint: "https://mcp.example.org/api",
      status: "approved",
      manifest: {
        version: "1", id: manifestId, name: "Staging MCP RLS test",
        endpoint: "https://mcp.example.org/api",
        tools: [{ name: "test_tool", description: "RLS fixture", inputSchema: { type: "object", properties: {}, additionalProperties: false } }]
      },
      approved_tools: [{ name: "test_tool", description: "RLS fixture", inputSchema: { type: "object", properties: {}, additionalProperties: false } }],
      reviewed_by: "staging-security-test",
      reviewed_at: new Date().toISOString()
    }
  });
  if (!approvedManifest.ok) throw new Error("Could not create approved MCP manifest fixture (HTTP " + approvedManifest.status + ").");

  const createdMcpConnection = await request("/rest/v1/integration_connections?select=id", {
    method: "POST",
    body: {
      user_id: userA.id,
      provider_id: "custom-mcp",
      manifest_id: manifestId,
      display_name: "AlBiDu staging MCP RLS test",
      status: "connected",
      granted_permissions: ["mcp:" + manifestId + ":test_tool"],
      provider_scopes: [],
      provider_account_ref: "staging-mcp-" + suffix,
      connected_at: new Date().toISOString()
    },
    prefer: "return=representation"
  });
  if (!createdMcpConnection.ok || !Array.isArray(createdMcpConnection.data) || !createdMcpConnection.data[0]?.id) {
    throw new Error("Could not create staging MCP connection fixture (HTTP " + createdMcpConnection.status + ").");
  }
  mcpConnectionId = createdMcpConnection.data[0].id;

  const createdGrant = await request("/rest/v1/integration_mcp_user_grants", {
    method: "POST",
    body: {
      user_id: userA.id,
      connection_id: mcpConnectionId,
      provider_id: "custom-mcp",
      manifest_id: manifestId,
      tool_name: "test_tool",
      permission_id: "mcp:" + manifestId + ":test_tool",
      status: "granted",
      granted_at: new Date().toISOString()
    }
  });
  if (!createdGrant.ok) throw new Error("Could not create staging MCP grant fixture (HTTP " + createdGrant.status + ").");

  const ownMcpConnection = await request(
    "/rest/v1/integration_connections?select=id,user_id,provider_id,manifest_id&id=eq." + encodeURIComponent(mcpConnectionId),
    { token: userA.accessToken, apiKey: anonKey }
  );
  assert.equal(ownMcpConnection.status, 200);
  assert.equal(ownMcpConnection.data?.length, 1, "User A must see own MCP connection.");
  assert.equal(ownMcpConnection.data[0].user_id, userA.id);
  assert.equal(ownMcpConnection.data[0].manifest_id, manifestId);

  const crossUserMcpConnection = await request(
    "/rest/v1/integration_connections?select=id,user_id&id=eq." + encodeURIComponent(mcpConnectionId),
    { token: userB.accessToken, apiKey: anonKey }
  );
  assert.equal(crossUserMcpConnection.status, 200);
  assert.deepEqual(crossUserMcpConnection.data, [], "User B must not see User A's MCP connection.");

  const ownMcpGrant = await request(
    "/rest/v1/integration_mcp_user_grants?select=id,user_id,connection_id,manifest_id,tool_name,status&manifest_id=eq." + encodeURIComponent(manifestId),
    { token: userA.accessToken, apiKey: anonKey }
  );
  assert.equal(ownMcpGrant.status, 200);
  assert.equal(ownMcpGrant.data?.length, 1, "User A must see own MCP tool grant.");

  const crossUserMcpGrant = await request(
    "/rest/v1/integration_mcp_user_grants?select=id,user_id&manifest_id=eq." + encodeURIComponent(manifestId),
    { token: userB.accessToken, apiKey: anonKey }
  );
  assert.equal(crossUserMcpGrant.status, 200);
  assert.deepEqual(crossUserMcpGrant.data, [], "User B must not see User A's MCP grant.");

  const approvedManifestRead = await request(
    "/rest/v1/integration_mcp_manifests?select=manifest_id,status&manifest_id=eq." + encodeURIComponent(manifestId),
    { token: userA.accessToken, apiKey: anonKey }
  );
  assert.equal(approvedManifestRead.status, 200);
  assert.equal(approvedManifestRead.data?.length, 1, "Authenticated users may read approved manifests.");

  const forgedMcpGrant = await request("/rest/v1/integration_mcp_user_grants", {
    method: "POST", token: userA.accessToken, apiKey: anonKey,
    body: {
      user_id: userA.id, connection_id: mcpConnectionId, provider_id: "custom-mcp",
      manifest_id: manifestId, tool_name: "forged_tool",
      permission_id: "mcp:" + manifestId + ":forged_tool", status: "granted"
    }
  });
  expectDenied(forgedMcpGrant, "Client-side MCP grant insert");

  const forgedMcpGrantUpdate = await request(
    "/rest/v1/integration_mcp_user_grants?manifest_id=eq." + encodeURIComponent(manifestId),
    { method: "PATCH", token: userA.accessToken, apiKey: anonKey, body: { status: "revoked" } }
  );
  expectDenied(forgedMcpGrantUpdate, "Client-side MCP grant mutation");

  const forgedManifest = await request("/rest/v1/integration_mcp_manifests", {
    method: "POST", token: userA.accessToken, apiKey: anonKey,
    body: {
      manifest_id: "forged-" + suffix, display_name: "Forged", endpoint: "https://mcp.example.org/api",
      status: "approved", manifest: {}, approved_tools: []
    }
  });
  expectDenied(forgedManifest, "Client-side MCP manifest insert");

  const ownRead = await request(
    "/rest/v1/integration_connections?select=id,user_id&id=eq." + encodeURIComponent(connectionId),
    { token: userA.accessToken, apiKey: anonKey }
  );
  assert.equal(ownRead.status, 200, "Owner must be able to read own connection metadata.");
  assert.equal(ownRead.data?.length, 1, "Owner must see exactly one own connection.");
  assert.equal(ownRead.data[0].user_id, userA.id);

  const crossUserRead = await request(
    "/rest/v1/integration_connections?select=id,user_id&id=eq." + encodeURIComponent(connectionId),
    { token: userB.accessToken, apiKey: anonKey }
  );
  assert.equal(crossUserRead.status, 200, "Other authenticated user may query, but RLS must filter rows.");
  assert.deepEqual(crossUserRead.data, [], "User B must not see User A's connection.");

  const forgedUpdate = await request(
    "/rest/v1/integration_connections?id=eq." + encodeURIComponent(connectionId),
    { method: "PATCH", token: userA.accessToken, apiKey: anonKey, body: { status: "revoked" } }
  );
  expectDenied(forgedUpdate, "Client-side connection status mutation");

  const forgedInsert = await request("/rest/v1/integration_connections", {
    method: "POST",
    token: userA.accessToken,
    apiKey: anonKey,
    body: {
      user_id: userA.id,
      provider_id: "github",
      display_name: "Forged",
      status: "connected",
      provider_account_ref: "forged-" + suffix
    }
  });
  expectDenied(forgedInsert, "Client-side connection insert");

  for (const table of ["integration_credentials", "integration_oauth_transactions", "integration_refresh_locks"]) {
    const denied = await request("/rest/v1/" + table + "?select=*", {
      token: userA.accessToken,
      apiKey: anonKey
    });
    expectDenied(denied, "Client read of " + table);
    const anonymousDenied = await request("/rest/v1/" + table + "?select=*", {
      token: anonKey,
      apiKey: anonKey
    });
    expectDenied(anonymousDenied, "Anonymous read of " + table);
  }

  const forgedAudit = await request("/rest/v1/integration_audit_log", {
    method: "POST",
    token: userA.accessToken,
    apiKey: anonKey,
    body: {
      user_id: userA.id,
      provider_id: "github",
      action: "forged.audit",
      outcome: "success"
    }
  });
  expectDenied(forgedAudit, "Client-side audit insert");

  const serviceRead = await request(
    "/rest/v1/integration_connections?select=id&id=eq." + encodeURIComponent(connectionId)
  );
  assert.equal(serviceRead.status, 200, "Service role must retain backend access.");
  assert.equal(serviceRead.data?.length, 1);

  console.log("Staging RLS security tests passed: connection and MCP grant isolation, approved-manifest visibility, client mutation denial, credential/OAuth/lock secrecy, audit protection and service-role access.");
} finally {
  if (mcpConnectionId) {
    await request("/rest/v1/integration_mcp_user_grants?connection_id=eq." + encodeURIComponent(mcpConnectionId), { method: "DELETE" });
    await request("/rest/v1/integration_connections?id=eq." + encodeURIComponent(mcpConnectionId), { method: "DELETE" });
  }
  for (const manifestId of manifestIds) {
    await request("/rest/v1/integration_mcp_manifests?manifest_id=eq." + encodeURIComponent(manifestId), { method: "DELETE" });
  }
  if (connectionId) {
    await request("/rest/v1/integration_connections?id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
  }
  for (const userId of createdUsers.reverse()) {
    await request("/auth/v1/admin/users/" + encodeURIComponent(userId), { method: "DELETE" });
  }
}
