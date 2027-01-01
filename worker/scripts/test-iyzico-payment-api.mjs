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


const callbackCalls = [];
const originalCallbackFetch = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  callbackCalls.push({ url: target, options });
  if (target.includes("/rest/v1/payment_orders?")) {
    return new Response(JSON.stringify([{
      id: "11111111-1111-4111-8111-111111111111",
      provider: "iyzico",
      provider_token: "token_test_123",
      amount_minor: 29900,
      currency: "TRY",
      status: "pending"
    }]), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (target.includes("/payment/iyzipos/checkoutform/auth/ecom/detail")) {
    return new Response(JSON.stringify({
      status: "success",
      paymentStatus: "SUCCESS",
      conversationId: "11111111-1111-4111-8111-111111111111",
      token: "token_test_123",
      currency: "TRY",
      fraudStatus: 1,
      paidPrice: "299.00",
      paymentId: "iyzico_payment_123"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (target.includes("/rest/v1/rpc/albidu_apply_verified_prime_payment")) {
    const args = JSON.parse(options.body);
    assert.equal(args.p_order_id, "11111111-1111-4111-8111-111111111111");
    assert.equal(args.p_provider_payment_id, "iyzico_payment_123");
    assert.equal(args.p_paid_amount_minor, 29900);
    assert.equal(args.p_fraud_status, 1);
    return new Response(JSON.stringify({ applied: true }), { status: 200 });
  }
  throw new Error("Unexpected mocked fetch URL: " + target);
};
try {
  const callback = await handleIyzicoCallback(
    new Request("https://worker.example/payments/iyzico/callback?token=token_test_123"),
    {
      IYZICO_ENABLED: "true",
      SUPABASE_URL: "https://supabase.example",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
      IYZICO_API_KEY: "test-api-key",
      IYZICO_SECRET_KEY: "test-secret",
      IYZICO_BASE_URL: "https://api.iyzipay.com"
    }
  );
  assert.equal(callback.status, 303);
  assert.match(callback.headers.get("Location"), /payment=success/);
  assert.equal(callbackCalls.length, 3);
  assert.ok(callbackCalls[1].options.headers.Authorization.startsWith("IYZWSv2 "));
} finally {
  globalThis.fetch = originalCallbackFetch;
}

console.log("iyzico payment API guard and callback tests passed");
