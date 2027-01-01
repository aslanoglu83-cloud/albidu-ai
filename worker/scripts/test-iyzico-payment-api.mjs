import assert from "node:assert/strict";
import { handleIyzicoInitialize, handleIyzicoCallback } from "../src/iyzico-payment-api.mjs";

const disabled = await handleIyzicoInitialize({
  body: {},
  env: { IYZICO_ENABLED: "false" },
  user: { id: "user-1", email: "user@example.com" },
  request: new Request("https://worker.example", { headers: { "CF-Connecting-IP": "203.0.113.10" } })
});
assert.equal(disabled.status, 503);
assert.equal((await disabled.json()).code, "PAYMENTS_DISABLED");

const unavailableCallback = await handleIyzicoCallback(
  new Request("https://worker.example/payments/iyzico/callback?token=not-a-real-token"),
  { IYZICO_ENABLED: "false" }
);
assert.equal(unavailableCallback.status, 303);
assert.match(unavailableCallback.headers.get("Location"), /payment=unavailable/);

let fetchCalls = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => {
  fetchCalls++;
  throw new Error("Unexpected network request in invalid-input test");
};
try {
  const invalidBuyer = await handleIyzicoInitialize({
    body: {
      plan_id: "prime-monthly",
      idempotency_key: "idempotency-key-0001",
      buyer: { name: "Test", email: "user@example.com" }
    },
    env: {
      IYZICO_ENABLED: "true",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
      IYZICO_API_KEY: "test-api-key",
      IYZICO_SECRET_KEY: "test-secret",
      IYZICO_BASE_URL: "https://api.iyzipay.com"
    },
    user: { id: "user-1", email: "user@example.com" },
    request: new Request("https://worker.example", { headers: { "CF-Connecting-IP": "203.0.113.10" } })
  });
  assert.equal(invalidBuyer.status, 400);
  assert.equal((await invalidBuyer.json()).code, "PAYMENT_INPUT_INVALID");
  assert.equal(fetchCalls, 0);
} finally {
  globalThis.fetch = originalFetch;
}

console.log("iyzico payment API guard tests passed");
