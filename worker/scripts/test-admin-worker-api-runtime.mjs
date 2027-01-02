import assert from "node:assert/strict";
import worker from "../src/index.js";

const originalFetch = globalThis.fetch;
const calls = [];
const adminId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const conversationId = "33333333-3333-4333-8333-333333333333";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
}

async function invoke(action, payload = {}, options = {}) {
  calls.length = 0;
  const env = {
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SUPABASE_SERVICE_ROLE_KEY: options.noServiceKey ? "" : "service-role-test-secret",
    ADMIN_EMAIL: "admin@example.test",
    ...(options.noLimiter ? {} : {
      INTEGRATION_RATE_LIMITER: { limit: async () => ({ success: !options.rateLimited }) }
    })
  };
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push({ url: url.toString(), method: init.method || "GET", headers: new Headers(init.headers || {}) });
    if (url.pathname === "/auth/v1/user") {
      return json({
        id: options.userRole === "user" ? userId : adminId,
        email: options.userRole === "user" ? "user@example.test" : "admin@example.test",
        app_metadata: { role: options.userRole || "admin" }
      });
    }
    if (url.pathname === "/rest/v1/rpc/admin_dashboard_stats_service") {
      assert.equal(new Headers(init.headers).get("Authorization"), "Bearer service-role-test-secret");
      return json({ total_users: 1, active_users_24h: 1, total_conversations: 1, total_messages: 2 });
    }
    if (url.pathname === "/rest/v1/profiles" && init.method !== "POST") {
      if (url.searchParams.get("select") === "id,email,created_at,last_sign_in_at") {
        return json([{ id: userId, email: "user@example.test", created_at: "2027-01-01T00:00:00Z", last_sign_in_at: null }]);
      }
      if (url.searchParams.get("select") === "id,email") {
        return json([{ id: userId, email: "user@example.test" }]);
      }
      if (url.searchParams.get("select") === "email") {
        return json([{ email: "user@example.test" }]);
      }
    }
    if (url.pathname === "/rest/v1/conversations" && init.method !== "POST") {
      if (url.searchParams.get("select") === "user_id,messages") {
        return json([{ user_id: userId, messages: [{ role: "user" }, { role: "assistant" }] }]);
      }
      return json([{
        id: conversationId,
        user_id: userId,
        title: "Test conversation",
        messages: [{ role: "user", content: "hello" }],
        created_at: "2027-01-01T00:00:00Z",
        updated_at: "2027-01-01T00:00:00Z"
      }]);
    }
    if (url.pathname === "/rest/v1/admin_audit_logs" && init.method === "POST") {
      const record = JSON.parse(init.body);
      assert.equal(record.admin_user_id, adminId);
      return new Response(null, { status: 201 });
    }
    return json({ message: "Unexpected mocked request: " + url.pathname }, 500);
  };
  try {
    const request = new Request("https://worker.test/", {
      method: "POST",
      headers: { Authorization: "Bearer mock-user-token", "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload })
    });
    return await worker.fetch(request, env, {});
  } finally {
    globalThis.fetch = originalFetch;
  }
}

try {
  let response = await invoke("admin.dashboard");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.total_messages, 2);

  response = await invoke("admin.users", { limit: 20, offset: 0 });
  assert.equal(response.status, 200);
  const users = (await response.json()).data;
  assert.equal(users[0].conversation_count, 1);
  assert.equal(users[0].message_count, 2);

  response = await invoke("admin.conversations", { limit: 20, offset: 0 });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data[0].user_email, "user@example.test");
  assert.ok(calls.some(call => call.url.includes("/rest/v1/admin_audit_logs")));

  response = await invoke("admin.conversation", { conversation_id: conversationId });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.user_email, "user@example.test");
  assert.ok(calls.some(call => call.url.includes("/rest/v1/admin_audit_logs")));

  response = await invoke("admin.dashboard", {}, { userRole: "user" });
  assert.equal(response.status, 403);
  assert.equal(calls.length, 1, "unauthorized users must not trigger service-role requests");

  response = await invoke("admin.dashboard", {}, { noServiceKey: true });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "ADMIN_SERVICE_UNAVAILABLE");

  response = await invoke("admin.dashboard", {}, { rateLimited: true });
  assert.equal(response.status, 200, "the site owner must bypass AlBiDu application rate limits");
  response = await invoke("admin.dashboard", {}, { noLimiter: true });
  assert.equal(response.status, 200, "the owner admin API must not depend on the app rate-limiter binding");

  console.log("Admin Worker API runtime authorization, data mapping, audit identity, and safe fallback tests passed");
} finally {
  globalThis.fetch = originalFetch;
}
