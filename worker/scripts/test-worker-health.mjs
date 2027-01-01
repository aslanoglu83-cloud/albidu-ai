import assert from "node:assert/strict";
import worker from "../src/index.js";

const response = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health"),
  {},
  {}
);

assert.equal(response.status, 200, "Health endpoint must return HTTP 200");
assert.match(response.headers.get("content-type") || "", /application\\/json/i);
assert.equal(response.headers.get("cache-control"), "no-store");
assert.match(response.headers.get("access-control-allow-methods") || "", /\\bGET\\b/i);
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
  /\\bGET\\b/i
);
assert.equal(preflight.headers.get("vary"), "Origin");

const wrongMethod = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health", { method: "POST" }),
  {},
  {}
);
assert.equal(wrongMethod.status, 405, "Health endpoint must reject non-GET methods");
assert.equal(wrongMethod.headers.get("allow"), "GET", "405 response must advertise the allowed method");

console.log("Worker health endpoint and CORS tests passed.");
