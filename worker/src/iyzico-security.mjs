const encoder = new TextEncoder();

function requiredString(value, name, max = 4096) {
  if (typeof value !== "string" || !value.length || value.length > max) {
    throw new TypeError(`Invalid ${name}`);
  }
  return value;
}

function validateUriPath(uriPath) {
  requiredString(uriPath, "uriPath", 2048);
  if (!uriPath.startsWith("/") || uriPath.startsWith("//") || uriPath.includes("?") || uriPath.includes("#") || /\\s/.test(uriPath)) {
    throw new TypeError("iyzico URI must be a path without host, query, fragment or whitespace");
  }
  return uriPath;
}

function createSecureRandomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256Hex(secretKey, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/**
 * Builds iyzico IYZWSv2 authorization for the exact serialized body sent on wire.
 * The caller must send the returned randomKey as x-iyzi-rnd and body unchanged.
 */
export async function createIyzicoAuthorization({
  apiKey,
  secretKey,
  uriPath,
  body = "",
  randomKey
}) {
  requiredString(apiKey, "apiKey", 512);
  requiredString(secretKey, "secretKey", 512);
  validateUriPath(uriPath);
  if (typeof body !== "string" || body.length > 256_000) {
    throw new TypeError("Invalid request body");
  }
  const requestRandomKey = randomKey === undefined
    ? createSecureRandomKey()
    : requiredString(randomKey, "randomKey", 256);

  const signature = await hmacSha256Hex(secretKey, requestRandomKey + uriPath + body);
  const authorizationPayload =
    `apiKey:${apiKey}&randomKey:${requestRandomKey}&signature:${signature}`;
  const encoded = btoa(unescape(encodeURIComponent(authorizationPayload)));

  return {
    authorization: `IYZWSv2 ${encoded}`,
    randomKey: requestRandomKey,
    signature
  };
}

/**
 * Verifies the iyzico HPP Checkout Form V3 webhook signature.
 * Only the documented HPP field order is supported here; unknown formats fail closed.
 */
export async function verifyIyzicoHppWebhookV3({
  secretKey,
  signatureHeader,
  eventType,
  iyziPaymentId,
  token,
  paymentConversationId,
  status
}) {
  requiredString(secretKey, "secretKey", 512);
  requiredString(signatureHeader, "signatureHeader", 256);
  const fields = [eventType, iyziPaymentId, token, paymentConversationId, status];
  for (const [index, value] of fields.entries()) {
    requiredString(value, `webhook field ${index}`, 512);
  }

  const expected = await hmacSha256Hex(secretKey, secretKey + fields.join(""));
  const actual = signatureHeader.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(actual)) return false;

  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return diff === 0;
}
