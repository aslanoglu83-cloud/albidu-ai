import assert from "node:assert/strict";
import worker from "../src/index.js";

const response = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health"),
  {},
  {}
);

assert.equal(response.status, 200, "Health endpoint must return HTTP 200");
assert.match(response.headers.get("content-type") || "", /application\/json/i);
assert.equal(response.headers.get("cache-control"), "no-store");
assert.match(response.headers.get("access-control-allow-methods") || "", /\bGET\b/i);
assert.equal(
  response.headers.get("access-control-allow-origin"),
  "https://aslanoglu83-cloud.github.io"
);

const body = await response.json();
assert.deepEqual(body, {
  ok: true,
  service: "albidu-ai-api",
  status: "healthy"
});

const preflight = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health", {
    method: "OPTIONS",
    headers: {
      Origin: "https://aslanoglu83-cloud.github.io",
      "Access-Control-Request-Method": "GET"
    }
  }),
  {},
  {}
);
assert.equal(preflight.status, 204, "CORS preflight must return HTTP 204");
assert.equal(
  preflight.headers.get("access-control-allow-origin"),
  "https://aslanoglu83-cloud.github.io"
);
assert.match(
  preflight.headers.get("access-control-allow-methods") || "",
  /\bGET\b/i
);
assert.equal(preflight.headers.get("vary"), "Origin");

const wrongMethod = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health", { method: "POST" }),
  {},
  {}
);
assert.equal(wrongMethod.status, 405, "Health endpoint must reject non-GET methods");
assert.equal(wrongMethod.headers.get("allow"), "GET", "405 response must advertise the allowed method");

const notReady = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/ready"),
  {},
  {}
);
assert.equal(notReady.status, 503, "Readiness must fail when critical bindings are missing");
const notReadyBody = await notReady.json();
assert.equal(notReadyBody.ok, false);
assert.equal(notReadyBody.status, "not_ready");
assert.deepEqual(notReadyBody.checks, {
  ai: false,
  database: false,
  auth: false,
  imageRateLimiter: false,
  chatRateLimiter: false
});

const ready = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/ready"),
  {
    AI: { run: async () => ({ image: "test" }) },
    DB: { prepare: () => ({}) },
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
    INTEGRATION_RATE_LIMITER: { limit: async () => ({ success: true }) },
    CHAT_RATE_LIMITER: { limit: async () => ({ success: true }) }
  },
  {}
);
assert.equal(ready.status, 200, "Readiness must pass when all critical bindings exist");
assert.deepEqual((await ready.json()).checks, {
  ai: true,
  database: true,
  auth: true,
  imageRateLimiter: true,
  chatRateLimiter: true
});

const wrongReadyMethod = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/ready", { method: "POST" }),
  {},
  {}
);
assert.equal(wrongReadyMethod.status, 405);
assert.equal(wrongReadyMethod.headers.get("allow"), "GET");

console.log("Worker liveness, readiness and CORS tests passed.");
