import assert from "node:assert/strict";
import worker from "../worker/src/index.js";

const originalFetch = globalThis.fetch;
const internalSecret = "PRIVATE_INTERNAL_ERROR_DETAIL_9382";
const requests = [];

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  requests.push({ url, method: init.method || "GET" });

  if (url.includes("/auth/v1/user")) {
    return new Response(JSON.stringify({
      id: "00000000-0000-4000-8000-000000000001",
      email: "ordinary-user@example.com"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }

  if (url.includes("/rest/v1/user_settings")) {
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  }

  if (url.includes("/rest/v1/user_memories")) {
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  }

  throw new Error("Unexpected outbound request in test: " + url);
};

try {
  const unauthorized = await worker.fetch(
    new Request("https://worker.test/", { method: "POST", body: JSON.stringify({ message: "Merhaba" }) }),
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      ADMIN_EMAIL: "admin@example.com",
      AI: { run: async () => { throw new Error(internalSecret); } }
    },
    { waitUntil() {} }
  );
  assert.equal(unauthorized.status, 401, "Missing bearer token must be rejected");

  const response = await worker.fetch(
    new Request("https://worker.test/", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-access-token",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "Merhaba", history: [], memory: "", userMessage: "" })
    }),
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      ADMIN_EMAIL: "admin@example.com",
      AI: { run: async () => { throw new Error(internalSecret); } }
    },
    { waitUntil() {} }
  );

  assert.equal(response.status, 500, "Unexpected model failures must return HTTP 500");
  assert.match(response.headers.get("content-type") || "", /application\/json/i);
  const payload = await response.json();
  assert.equal(payload.code, "INTERNAL_ERROR");
  assert.equal(typeof payload.error, "string");
  assert.ok(payload.error.length > 0);
  assert.equal(JSON.stringify(payload).includes(internalSecret), false, "Internal exception details must not reach clients");
  assert.ok(requests.some(item => item.url.includes("/auth/v1/user")), "Supabase token verification must be exercised");

  console.log("PASS missing bearer token returns HTTP 401");
  console.log("PASS unexpected AI failure returns safe JSON HTTP 500 without internal details");
  console.log("WORKER_ERROR_CONTRACT_TESTS_PASSED");
} finally {
  globalThis.fetch = originalFetch;
}
