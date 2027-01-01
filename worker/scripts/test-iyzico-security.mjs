import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  createIyzicoAuthorization,
  verifyIyzicoHppWebhookV3
} from "../src/iyzico-security.mjs";

const apiKey = "test-api-key";
const secretKey = "test-secret-key";
const randomKey = "202701021234567890";
const uriPath = "/payment/iyzipos/checkoutform/initialize/auth/ecom";
const body = JSON.stringify({ locale: "tr", price: "299.00", currency: "TRY" });

const result = await createIyzicoAuthorization({
  apiKey, secretKey, randomKey, uriPath, body
});
const expectedSignature = createHmac("sha256", secretKey)
  .update(randomKey + uriPath + body)
  .digest("hex");
assert.equal(result.signature, expectedSignature);
assert.match(result.authorization, /^IYZWSv2 [A-Za-z0-9+/]+=*$/);
assert.equal(result.randomKey, randomKey);
const decoded = Buffer.from(result.authorization.slice(7), "base64").toString("utf8");
assert.equal(decoded, `apiKey:${apiKey}&randomKey:${randomKey}&signature:${expectedSignature}`);

await assert.rejects(() => createIyzicoAuthorization({
  apiKey, secretKey, randomKey, uriPath: "https://api.iyzipay.com" + uriPath, body
}));
await assert.rejects(() => createIyzicoAuthorization({
  apiKey, secretKey, randomKey, uriPath: uriPath + "?query=1", body
}));
await assert.rejects(() => createIyzicoAuthorization({
  apiKey, secretKey, randomKey, uriPath, body: {}
}));

const webhook = {
  secretKey,
  eventType: "CHECKOUT_FORM_AUTH",
  iyziPaymentId: "123456",
  token: "token-abc",
  paymentConversationId: "order-123",
  status: "SUCCESS"
};
const webhookSignature = createHmac("sha256", secretKey)
  .update(webhook.secretKey === secretKey
    ? webhook.eventType + webhook.iyziPaymentId + webhook.token +
      webhook.paymentConversationId + webhook.status
    : "")
  .digest("hex");
assert.equal(await verifyIyzicoHppWebhookV3({
  ...webhook, signatureHeader: webhookSignature
}), true);
assert.equal(await verifyIyzicoHppWebhookV3({
  ...webhook, signatureHeader: webhookSignature.toUpperCase()
}), true);
assert.equal(await verifyIyzicoHppWebhookV3({
  ...webhook, signatureHeader: "0".repeat(64)
}), false);
assert.equal(await verifyIyzicoHppWebhookV3({
  ...webhook, signatureHeader: "not-a-signature"
}), false);
await assert.rejects(() => verifyIyzicoHppWebhookV3({
  ...webhook, status: "", signatureHeader: webhookSignature
}));

console.log("iyzico IYZWSv2 and HPP V3 security tests passed.");
