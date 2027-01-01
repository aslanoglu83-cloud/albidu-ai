import assert from "node:assert/strict";
import { handleIyzicoInitialize, handleIyzicoCallback, handleIyzicoWebhook } from "../src/iyzico-payment-api.mjs";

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



const webhookSecret = "webhook-test-secret";
const webhookPayload = {
  paymentConversationId: "11111111-1111-4111-8111-111111111111",
  merchantId: 123456,
  status: "SUCCESS",
  token: "token_test_123",
  iyziReferenceCode: "event_test_123",
  iyziEventType: "CHECKOUT_FORM_AUTH",
  iyziEventTime: 1766733201159,
  iyziPaymentId: "iyzico_payment_123"
};
const webhookRaw = JSON.stringify(webhookPayload);
const webhookKey = webhookSecret + webhookPayload.iyziEventType +
  webhookPayload.iyziPaymentId + webhookPayload.token +
  webhookPayload.paymentConversationId + webhookPayload.status;
const webhookCryptoKey = await crypto.subtle.importKey(
  "raw", new TextEncoder().encode(webhookSecret),
  { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
);
const webhookSignature = [...new Uint8Array(await crypto.subtle.sign(
  "HMAC", webhookCryptoKey, new TextEncoder().encode(webhookKey)
))].map(byte => byte.toString(16).padStart(2, "0")).join("");
const webhookEnv = {
  IYZICO_ENABLED: "true",
  IYZICO_WEBHOOK_V3_ENABLED: "true",
  SUPABASE_URL: "https://supabase.example",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
  IYZICO_API_KEY: "test-api-key",
  IYZICO_SECRET_KEY: webhookSecret,
  IYZICO_BASE_URL: "https://api.iyzipay.com"
};

let webhookFetchCalls = 0;
const originalWebhookFetch = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  webhookFetchCalls++;
  const target = String(url);
  if (target.includes("/rest/v1/payment_webhook_events?select=")) {
    return new Response("[]", { status: 200 });
  }
  if (target.endsWith("/rest/v1/payment_webhook_events")) {
    assert.equal(options.method, "POST");
    const eventRow = JSON.parse(options.body);
    assert.equal(eventRow.provider_event_id, "event_test_123");
    assert.equal(eventRow.status, "processing");
    return new Response("", { status: 201 });
  }
  if (target.includes("/rest/v1/payment_orders?select=")) {
    return new Response(JSON.stringify([{
      id: webhookPayload.paymentConversationId,
      provider: "iyzico",
      provider_token: webhookPayload.token,
      amount_minor: 29900,
      currency: "TRY",
      status: "pending"
    }]), { status: 200 });
  }
  if (target.includes("/payment/iyzipos/checkoutform/auth/ecom/detail")) {
    return new Response(JSON.stringify({
      status: "success", paymentStatus: "SUCCESS",
      conversationId: webhookPayload.paymentConversationId,
      token: webhookPayload.token, currency: "TRY", fraudStatus: 1,
      paidPrice: "299.00", paymentId: webhookPayload.iyziPaymentId
    }), { status: 200 });
  }
  if (target.includes("/rest/v1/rpc/albidu_apply_verified_prime_payment")) {
    const args = JSON.parse(options.body);
    assert.equal(args.p_provider_payment_id, webhookPayload.iyziPaymentId);
    assert.equal(args.p_paid_amount_minor, 29900);
    return new Response(JSON.stringify({ applied: true }), { status: 200 });
  }
  if (target.includes("/rest/v1/payment_webhook_events?provider=")) {
    assert.equal(options.method, "PATCH");
    assert.match(options.body, /"status":"applied"/);
    return new Response(null, { status: 204 });
  }
  throw new Error("Unexpected webhook mock URL: " + target);
};
try {
  const invalidSignature = await handleIyzicoWebhook(
    new Request("https://worker.example/payments/iyzico/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-IYZ-SIGNATURE-V3": "0".repeat(64) },
      body: webhookRaw
    }),
    webhookEnv
  );
  assert.equal(invalidSignature.status, 401);
  assert.equal(webhookFetchCalls, 0);

  const webhook = await handleIyzicoWebhook(
    new Request("https://worker.example/payments/iyzico/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-IYZ-SIGNATURE-V3": webhookSignature },
      body: webhookRaw
    }),
    webhookEnv
  );
  assert.equal(webhook.status, 200);
  assert.deepEqual(await webhook.json(), { received: true, applied: true });
  assert.equal(webhookFetchCalls, 6);

  const payloadDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(webhookRaw));
  const payloadHash = [...new Uint8Array(payloadDigest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  let duplicateFetchCalls = 0;
  globalThis.fetch = async url => {
    duplicateFetchCalls++;
    assert.ok(String(url).includes("/rest/v1/payment_webhook_events?select="));
    return new Response(JSON.stringify([{
      provider_event_id: "event_test_123",
      payload_sha256: payloadHash,
      status: "applied"
    }]), { status: 200 });
  };
  const duplicateWebhook = await handleIyzicoWebhook(
    new Request("https://worker.example/payments/iyzico/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-IYZ-SIGNATURE-V3": webhookSignature },
      body: webhookRaw
    }),
    webhookEnv
  );
  assert.equal(duplicateWebhook.status, 200);
  assert.deepEqual(await duplicateWebhook.json(), { received: true, duplicate: true });
  assert.equal(duplicateFetchCalls, 1);
} finally {
  globalThis.fetch = originalWebhookFetch;
}

console.log("iyzico payment API guard, callback and webhook tests passed");
