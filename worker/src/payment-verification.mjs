function required(value, name) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`Missing or invalid ${name}`);
  }
  return value.trim();
}

export function decimalTryToMinorUnits(value) {
  const input = typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(2)
    : String(value ?? "").trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(input);
  if (!match) throw new TypeError("Invalid TRY amount");

  const fraction = match[2] || "";
  if (fraction.length > 2 && /[1-9]/.test(fraction.slice(2))) {
    throw new TypeError("TRY amount has fractional kuruş precision");
  }
  const kuruş = (fraction + "00").slice(0, 2);
  const minor = Number(match[1]) * 100 + Number(kuruş);
  if (!Number.isSafeInteger(minor) || minor <= 0) {
    throw new TypeError("TRY amount is outside supported range");
  }
  return minor;
}

/**
 * Converts an authoritative iyzico CF-Retrieve response into the exact
 * service-role RPC arguments. It never trusts callback query/body status.
 */
export function buildVerifiedPrimeActivation({
  order,
  retrieve
}) {
  if (!order || typeof order !== "object" || !retrieve || typeof retrieve !== "object") {
    throw new TypeError("Payment order and retrieve response are required");
  }

  const orderId = required(order.id, "order.id");
  const providerToken = required(order.provider_token, "order.provider_token");
  const provider = required(order.provider, "order.provider");
  if (provider !== "iyzico") throw new TypeError("Unsupported payment provider");

  if (required(retrieve.status, "retrieve.status").toLowerCase() !== "success") {
    throw new Error("IYZICO_RETRIEVE_NOT_SUCCESS");
  }
  if (required(retrieve.paymentStatus, "retrieve.paymentStatus").toUpperCase() !== "SUCCESS") {
    throw new Error("IYZICO_PAYMENT_NOT_SUCCESS");
  }
  if (String(retrieve.conversationId || "") !== orderId) {
    throw new Error("IYZICO_CONVERSATION_MISMATCH");
  }
  if (String(retrieve.token || "") !== providerToken) {
    throw new Error("IYZICO_TOKEN_MISMATCH");
  }
  if (String(retrieve.currency || "").toUpperCase() !== "TRY") {
    throw new Error("IYZICO_CURRENCY_MISMATCH");
  }
  if (Number(retrieve.fraudStatus) !== 1) {
    throw new Error("IYZICO_FRAUD_REVIEW_REQUIRED");
  }

  const expectedMinor = Number(order.amount_minor);
  const paidMinor = decimalTryToMinorUnits(retrieve.paidPrice);
  if (!Number.isSafeInteger(expectedMinor) || expectedMinor <= 0 || paidMinor !== expectedMinor) {
    throw new Error("IYZICO_PAID_AMOUNT_MISMATCH");
  }

  const paymentId = required(String(retrieve.paymentId || ""), "retrieve.paymentId");
  return {
    p_order_id: orderId,
    p_provider_payment_id: paymentId,
    p_paid_amount_minor: paidMinor,
    p_currency: "TRY",
    p_provider_status: "SUCCESS",
    p_fraud_status: 1
  };
}
