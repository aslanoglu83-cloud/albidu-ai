import { createIyzicoAuthorization } from "./iyzico-security.mjs";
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
