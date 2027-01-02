import assert from "node:assert/strict";
import Worker from "../src/index.js";

const originalFetch = globalThis.fetch;
const user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", email: "member@example.com", app_metadata: {} };
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith("/auth/v1/user")) {
    return new Response(JSON.stringify(user), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return originalFetch(url, init);
};

async function call(env) {
  const request = new Request("https://worker.test/", {
    method: "POST",
    headers: { Authorization: "Bearer test-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "task.create_from_text", text: "Test reminder" })
  });
  const response = await Worker.fetch(request, env, {});
  return { status: response.status, body: await response.json() };
}

try {
  let aiCalls = 0;
  let limiterKey = "";
  const denied = await call({
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    AI: { run: async () => { aiCalls++; return { response: "should not run" }; } },
    CHAT_RATE_LIMITER: { limit: async ({ key }) => { limiterKey = key; return { success: false }; } }
  });
  assert.equal(denied.status, 429);
  assert.equal(denied.body.code, "CHAT_RATE_LIMITED");
  assert.equal(limiterKey, "chat-api:" + user.id);
  assert.equal(aiCalls, 0, "rate-limited requests must not reach AI inference");

  const allowed = await call({
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    AI: { run: async () => ({ response: "{}" }) },
    CHAT_RATE_LIMITER: { limit: async () => ({ success: true }) }
  });
  assert.equal(allowed.status, 503);
  assert.equal(allowed.body.code, "QUOTA_SERVICE_UNAVAILABLE",
    "allowed requests should pass the rate limit and continue to quota validation");

  const missing = await call({
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "test-key"
  });
  assert.equal(missing.status, 503);
  assert.equal(missing.body.code, "CHAT_RATE_LIMITER_UNAVAILABLE",
    "missing rate-limit binding must fail closed for regular users");

  // Verified site owner bypasses the AlBiDu application-level chat limiter.
  user.email = "admin@example.com";
  const adminWithoutLimiter = await call({
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    ADMIN_EMAIL: "admin@example.com"
  });
  assert.notEqual(adminWithoutLimiter.body.code, "CHAT_RATE_LIMITER_UNAVAILABLE");
  assert.notEqual(adminWithoutLimiter.body.code, "CHAT_RATE_LIMITED",
    "admin requests must not be blocked by the AlBiDu chat limiter");

  console.log("Chat inference rate-limit and admin-exemption tests passed.");
} finally {
  globalThis.fetch = originalFetch;
}
