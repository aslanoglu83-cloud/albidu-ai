import { createIyzicoAuthorization, verifyIyzicoHppWebhookV3 } from "./iyzico-security.mjs";
import { buildVerifiedPrimeActivation } from "./payment-verification.mjs";

const INIT_PATH = "/payment/iyzipos/checkoutform/initialize/auth/ecom";
const RETRIEVE_PATH = "/payment/iyzipos/checkoutform/auth/ecom/detail";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function clean(value, max = 512, pattern = null) {
  if (typeof value !== "string") return "";
  const result = value.trim();
  return result && result.length <= max && (!pattern || pattern.test(result)) ? result : "";
}

function adminHeaders(env) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

async function db(env, path, options = {}) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: { ...adminHeaders(env), ...(options.headers || {}) }
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { throw new Error("DB_INVALID_RESPONSE"); }
  if (!response.ok) throw new Error(`DB_HTTP_${response.status}`);
  return data;
}

async function provider(env, path, payload) {
  const base = clean(env.IYZICO_BASE_URL, 300);
  if (!/^https:\/\//i.test(base) || !env.IYZICO_API_KEY || !env.IYZICO_SECRET_KEY) {
    throw new Error("IYZICO_CONFIG_MISSING");
  }
  const body = JSON.stringify(payload);
  const auth = await createIyzicoAuthorization({
    apiKey: env.IYZICO_API_KEY,
    secretKey: env.IYZICO_SECRET_KEY,
    uriPath: path,
    body
  });
  const response = await fetch(base.replace(/\/+$/, "") + path, {
    method: "POST",
    headers: {
      Authorization: auth.authorization,
      "x-iyzi-rnd": auth.randomKey,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body
  });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error("IYZICO_INVALID_RESPONSE"); }
  if (!response.ok || String(data.status || "").toLowerCase() !== "success") {
    throw new Error("IYZICO_REQUEST_FAILED");
  }
  return data;
}

function redirect(env, result) {
  const base = clean(env.APP_ORIGIN, 500) || "https://aslanoglu83-cloud.github.io/albidu-ai";
  const url = new URL("/", base);
  url.searchParams.set("payment", result);
  return new Response(null, { status: 303, headers: { Location: url.toString(), "Cache-Control": "no-store" } });
}

async function callbackToken(request) {
  if (request.method === "GET") return new URL(request.url).searchParams.get("token") || "";
  const type = request.headers.get("content-type") || "";
  if (!/application\/(json|x-www-form-urlencoded)/i.test(type)) return "";
  const raw = await request.text();
  if (raw.length > 12000) return "";
  if (/application\/json/i.test(type)) {
    try { return String(JSON.parse(raw)?.token || ""); } catch { return ""; }
  }
  return new URLSearchParams(raw).get("token") || "";
}

export async function handleIyzicoCallback(request, env) {
  if (env.IYZICO_ENABLED !== "true" || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return redirect(env, "unavailable");
  }
  try {
    const token = clean(await callbackToken(request), 512, /^[A-Za-z0-9_-]+$/);
    if (!token) return redirect(env, "failed");
    const rows = await db(env,
      `payment_orders?select=id,provider,provider_token,amount_minor,currency,status&provider=eq.iyzico&provider_token=eq.${encodeURIComponent(token)}&limit=1`);
    const order = Array.isArray(rows) ? rows[0] : null;
    if (!order) return redirect(env, "failed");
    if (order.status === "paid") return redirect(env, "success");
    if (!["created", "pending"].includes(order.status)) return redirect(env, "failed");

    const retrieved = await provider(env, RETRIEVE_PATH, { locale: "tr", conversationId: order.id, token });
    const rpcArgs = buildVerifiedPrimeActivation({ order, retrieve: retrieved });
    await db(env, "rpc/albidu_apply_verified_prime_payment", {
      method: "POST",
      body: JSON.stringify(rpcArgs)
    });
    return redirect(env, "success");
  } catch (error) {
    console.error("IYZICO_CALLBACK_FAILED", String(error?.message || "unknown").slice(0, 80));
    return redirect(env, "failed");
  }
}

export async function handleIyzicoInitialize({ body, env, user, request }) {
  if (env.IYZICO_ENABLED !== "true") {
    return json({ error: "Prime ödeme sistemi henüz etkinleştirilmedi.", code: "PAYMENTS_DISABLED" }, 503);
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.IYZICO_API_KEY || !env.IYZICO_SECRET_KEY || !env.IYZICO_BASE_URL) {
    return json({ error: "Ödeme altyapısı yapılandırması eksik.", code: "PAYMENT_CONFIG_MISSING" }, 503);
  }

  const planId = clean(body.plan_id, 48, /^[a-z][a-z0-9_-]+$/);
  const idem = clean(body.idempotency_key, 160, /^[A-Za-z0-9_-]{16,160}$/);
  const b = body.buyer && typeof body.buyer === "object" && !Array.isArray(body.buyer) ? body.buyer : {};
  const buyer = {
    name: clean(b.name, 50),
    surname: clean(b.surname, 50),
    email: clean(b.email, 254, /^[^\s@]+@[^\s@]+\.[^\s@]+$/),
    gsmNumber: clean(b.gsmNumber, 20, /^\+[1-9]\d{7,14}$/),
    identityNumber: clean(b.identityNumber, 11, /^\d{10,11}$/),
    registrationAddress: clean(b.registrationAddress, 300),
    city: clean(b.city, 80),
    country: clean(b.country, 80)
  };
  if (!planId || !idem || Object.values(buyer).some(value => !value)) {
    return json({ error: "Plan veya alıcı bilgileri eksik ya da geçersiz.", code: "PAYMENT_INPUT_INVALID" }, 400);
  }
  if (buyer.email.toLowerCase() !== String(user.email || "").toLowerCase()) {
    return json({ error: "Ödeme e-posta adresi oturum hesabıyla eşleşmelidir.", code: "PAYMENT_EMAIL_MISMATCH" }, 400);
  }

  let createdOrderId = null;
  try {
    const plans = await db(env,
      `payment_plan_catalog?select=plan_id,display_name,amount_minor,currency&plan_id=eq.${encodeURIComponent(planId)}&active=eq.true&limit=1`);
    const plan = Array.isArray(plans) ? plans[0] : null;
    if (!plan || plan.currency !== "TRY") return json({ error: "Prime paketi bulunamadı.", code: "PLAN_NOT_FOUND" }, 404);

    const existing = await db(env,
      `payment_orders?select=id,checkout_url,status,expires_at&user_id=eq.${user.id}&idempotency_key=eq.${encodeURIComponent(idem)}&limit=1`);
    if (Array.isArray(existing) && existing[0]) {
      const old = existing[0];
      if (old.status === "pending" && old.checkout_url && Date.parse(old.expires_at) > Date.now()) {
        return json({ checkout_url: old.checkout_url, order_id: old.id, reused: true });
      }
      return json({ error: "Bu işlem anahtarı daha önce kullanılmış.", code: "IDEMPOTENCY_KEY_USED" }, 409);
    }

    const inserted = await db(env, "payment_orders", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: user.id, plan_id: plan.plan_id, provider: "iyzico",
        idempotency_key: idem, amount_minor: plan.amount_minor,
        currency: "TRY", status: "created"
      })
    });
    const order = Array.isArray(inserted) ? inserted[0] : null;
    if (!order?.id) throw new Error("ORDER_CREATE_FAILED");
    createdOrderId = order.id;

    const price = (Number(plan.amount_minor) / 100).toFixed(2);
    const clientIp = clean(request.headers.get("CF-Connecting-IP"), 64);
    if (!clientIp) throw new Error("CLIENT_IP_UNAVAILABLE");
    const callbackUrl = new URL("/payments/iyzico/callback",
      clean(env.WORKER_PUBLIC_URL, 500) || "https://albidu-ai-api.aslanoglu83.workers.dev").toString();
    const address = {
      contactName: `${buyer.name} ${buyer.surname}`,
      city: buyer.city, country: buyer.country, address: buyer.registrationAddress
    };
    const init = await provider(env, INIT_PATH, {
      locale: "tr", conversationId: order.id, price, paidPrice: price,
      currency: "TRY", basketId: order.id, paymentGroup: "PRODUCT",
      callbackUrl, enabledInstallments: [1],
      buyer: {
        id: user.id, ...buyer,
        ip: clientIp
      },
      shippingAddress: address, billingAddress: address,
      basketItems: [{
        id: plan.plan_id, name: plan.display_name,
        category1: "Digital", itemType: "VIRTUAL", price
      }]
    });
    const token = clean(init.token, 512, /^[A-Za-z0-9_-]+$/);
    const checkoutUrl = clean(init.paymentPageUrl, 2048, /^https:\/\//i);
    let checkoutHost = "";
    try { checkoutHost = new URL(checkoutUrl).hostname.toLowerCase(); } catch {}
    if (!token || !checkoutUrl || !(checkoutHost === "iyzipay.com" || checkoutHost.endsWith(".iyzipay.com"))) {
      throw new Error("CHECKOUT_URL_MISSING_OR_UNTRUSTED");
    }

    await db(env, `payment_orders?id=eq.${order.id}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        provider_token: token, provider_order_id: token,
        checkout_url: checkoutUrl, status: "pending",
        expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString()
      })
    });
    return json({ checkout_url: checkoutUrl, order_id: order.id, reused: false });
  } catch (error) {
    if (createdOrderId) {
      try {
        await db(env, `payment_orders?id=eq.${createdOrderId}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "failed" })
        });
      } catch { console.error("IYZICO_ORDER_FAILURE_UPDATE_ERROR"); }
    }
    console.error("IYZICO_INITIALIZE_FAILED", String(error?.message || "unknown").slice(0, 80));
    return json({ error: "Ödeme oturumu oluşturulamadı.", code: "PAYMENT_INITIALIZE_FAILED" }, 502);
  }
}


async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function setWebhookEventStatus(env, eventId, status, failureCode = null) {
  await db(env, `payment_webhook_events?provider=eq.iyzico&provider_event_id=eq.${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      status,
      processed_at: status === "applied" || status === "ignored" ? new Date().toISOString() : null,
      failure_code: failureCode
    })
  });
}

/**
 * Authenticates iyzico HPP V3 notifications, then independently retrieves
 * the payment from iyzico before granting Prime. The database RPC is the
 * final atomic/idempotent activation boundary.
 */
export async function handleIyzicoWebhook(request, env) {
  if (request.method !== "POST") return json({ error: "POST required" }, 405);
  if (env.IYZICO_ENABLED !== "true" || env.IYZICO_WEBHOOK_V3_ENABLED !== "true") {
    return json({ error: "Webhook is not enabled" }, 503);
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY ||
      !env.IYZICO_API_KEY || !env.IYZICO_SECRET_KEY || !env.IYZICO_BASE_URL) {
    return json({ error: "Webhook configuration is incomplete" }, 503);
  }

  let raw = "";
  try {
    const type = request.headers.get("content-type") || "";
    if (type.toLowerCase().split(";")[0].trim() !== "application/json") return json({ error: "JSON required" }, 415);
    raw = await request.text();
    if (!raw || raw.length > 16000) return json({ error: "Invalid payload size" }, 413);
  } catch {
    return json({ error: "Payload could not be read" }, 400);
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return json({ error: "Invalid event" }, 400);
  }

  const eventType = clean(event.iyziEventType, 120);
  const paymentId = clean(String(event.iyziPaymentId ?? ""), 200);
  const token = clean(event.token, 512, /^[A-Za-z0-9_-]+$/);
  const conversationId = clean(event.paymentConversationId, 200);
  const status = clean(event.status, 40).toUpperCase();
  const signature = request.headers.get("X-IYZ-SIGNATURE-V3") || "";
  if (!eventType || !paymentId || !token || !conversationId || !status || !signature) {
    return json({ error: "Required webhook fields are missing" }, 400);
  }

  let validSignature = false;
  try {
    validSignature = await verifyIyzicoHppWebhookV3({
      secretKey: env.IYZICO_SECRET_KEY,
      signatureHeader: signature,
      eventType,
      iyziPaymentId: paymentId,
      token,
      paymentConversationId: conversationId,
      status
    });
  } catch {
    validSignature = false;
  }
  if (!validSignature) return json({ error: "Invalid webhook signature" }, 401);

  const payloadHash = await sha256Hex(raw);
  const eventId = clean(event.iyziReferenceCode, 200) || payloadHash;
  let eventRecorded = false;

  try {
    const existingRows = await db(env,
      `payment_webhook_events?select=provider_event_id,payload_sha256,status&provider=eq.iyzico&provider_event_id=eq.${encodeURIComponent(eventId)}&limit=1`);
    const existing = Array.isArray(existingRows) ? existingRows[0] : null;
    if (existing && existing.payload_sha256 !== payloadHash) {
      return json({ error: "Webhook event identifier collision" }, 409);
    }
    if (existing && ["applied", "ignored"].includes(existing.status)) {
      return json({ received: true, duplicate: true });
    }

    if (!existing) {
      await db(env, "payment_webhook_events", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          provider: "iyzico",
          provider_event_id: eventId,
          event_type: eventType,
          payload_sha256: payloadHash,
          status: "processing"
        })
      });
    } else {
      await setWebhookEventStatus(env, eventId, "processing");
    }
    eventRecorded = true;

    if (eventType !== "CHECKOUT_FORM_AUTH") {
      await setWebhookEventStatus(env, eventId, "ignored", "UNSUPPORTED_EVENT_TYPE");
      return json({ received: true, ignored: true });
    }

    const orders = await db(env,
      `payment_orders?select=id,provider,provider_token,amount_minor,currency,status&provider=eq.iyzico&provider_token=eq.${encodeURIComponent(token)}&limit=1`);
    const order = Array.isArray(orders) ? orders[0] : null;
    if (!order || order.id !== conversationId) {
      await setWebhookEventStatus(env, eventId, "ignored", "ORDER_NOT_MATCHED");
      return json({ received: true, ignored: true });
    }

    if (order.status === "paid") {
      await setWebhookEventStatus(env, eventId, "applied");
      return json({ received: true, duplicate: true });
    }
    if (!["created", "pending"].includes(order.status)) {
      await setWebhookEventStatus(env, eventId, "ignored", "ORDER_NOT_PAYABLE");
      return json({ received: true, ignored: true });
    }

    if (status === "FAILURE") {
      await db(env, `payment_orders?id=eq.${encodeURIComponent(order.id)}&status=in.(created,pending)`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ status: "failed" })
      });
      await setWebhookEventStatus(env, eventId, "ignored", "PAYMENT_FAILURE");
      return json({ received: true });
    }

    if (status !== "SUCCESS") {
      await setWebhookEventStatus(env, eventId, "ignored", "NON_FINAL_PAYMENT_STATUS");
      return json({ received: true, ignored: true });
    }

    const retrieved = await provider(env, RETRIEVE_PATH, { locale: "tr", conversationId: order.id, token });
    if (String(retrieved.paymentId || "") !== paymentId) {
      throw new Error("IYZICO_WEBHOOK_PAYMENT_ID_MISMATCH");
    }
    const rpcArgs = buildVerifiedPrimeActivation({ order, retrieve: retrieved });
    await db(env, "rpc/albidu_apply_verified_prime_payment", {
      method: "POST",
      body: JSON.stringify(rpcArgs)
    });
    await setWebhookEventStatus(env, eventId, "applied");
    return json({ received: true, applied: true });
  } catch (error) {
    if (eventRecorded) {
      try {
        await setWebhookEventStatus(env, eventId, "failed", clean(String(error?.message || "WEBHOOK_PROCESSING_FAILED"), 80));
      } catch {
        console.error("IYZICO_WEBHOOK_EVENT_STATUS_UPDATE_FAILED");
      }
    }
    console.error("IYZICO_WEBHOOK_FAILED", clean(String(error?.message || "unknown"), 80));
    return json({ error: "Webhook processing failed" }, 500);
  }
}
