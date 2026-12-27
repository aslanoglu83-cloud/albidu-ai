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

  console.log("Staging RLS security tests passed: user isolation, mutation denial, credential/OAuth/lock secrecy, audit protection and service-role access.");
} finally {
  if (connectionId) {
    await request("/rest/v1/integration_connections?id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
  }
  for (const userId of createdUsers.reverse()) {
    await request("/auth/v1/admin/users/" + encodeURIComponent(userId), { method: "DELETE" });
  }
}
