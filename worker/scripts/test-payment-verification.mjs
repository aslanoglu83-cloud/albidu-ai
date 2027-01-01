import assert from "node:assert/strict";
import {
  decimalTryToMinorUnits,
  buildVerifiedPrimeActivation
} from "../src/payment-verification.mjs";

assert.equal(decimalTryToMinorUnits("299"), 29900);
assert.equal(decimalTryToMinorUnits("299.0"), 29900);
assert.equal(decimalTryToMinorUnits("299.00"), 29900);
assert.equal(decimalTryToMinorUnits("299.000000"), 29900);
assert.throws(() => decimalTryToMinorUnits("299.001"));
assert.throws(() => decimalTryToMinorUnits("-1.00"));
assert.throws(() => decimalTryToMinorUnits("1e3"));
assert.throws(() => decimalTryToMinorUnits(""));

const order = {
  id: "00000000-0000-4000-8000-000000000001",
  provider: "iyzico",
  provider_token: "iyzi-token-abc",
  amount_minor: 29900
};
const retrieve = {
  status: "success",
  paymentStatus: "SUCCESS",
  conversationId: order.id,
  token: order.provider_token,
  currency: "TRY",
  paidPrice: "299.00",
  fraudStatus: 1,
  paymentId: "iyzi-payment-123"
};
assert.deepEqual(buildVerifiedPrimeActivation({ order, retrieve }), {
  p_order_id: order.id,
  p_provider_payment_id: "iyzi-payment-123",
  p_paid_amount_minor: 29900,
  p_currency: "TRY",
  p_provider_status: "SUCCESS",
  p_fraud_status: 1
});

for (const [field, value, code] of [
  ["status", "failure", "IYZICO_RETRIEVE_NOT_SUCCESS"],
  ["paymentStatus", "FAILURE", "IYZICO_PAYMENT_NOT_SUCCESS"],
  ["conversationId", "another-order", "IYZICO_CONVERSATION_MISMATCH"],
  ["token", "another-token", "IYZICO_TOKEN_MISMATCH"],
  ["currency", "USD", "IYZICO_CURRENCY_MISMATCH"],
  ["fraudStatus", 0, "IYZICO_FRAUD_REVIEW_REQUIRED"],
  ["paidPrice", "298.99", "IYZICO_PAID_AMOUNT_MISMATCH"]
]) {
  assert.throws(() => buildVerifiedPrimeActivation({
    order,
    retrieve: { ...retrieve, [field]: value }
  }), new RegExp(code));
}
assert.throws(() => buildVerifiedPrimeActivation({
  order: { ...order, provider: "paytr" }, retrieve
}), /Unsupported payment provider/);

console.log("iyzico authoritative retrieve validation tests passed.");
