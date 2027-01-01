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

const body = await response.json();
assert.deepEqual(body, {
  ok: true,
  service: "albidu-ai-api",
  status: "healthy"
});

const wrongMethod = await worker.fetch(
  new Request("https://albidu-ai-api.example.workers.dev/health", { method: "POST" }),
  {},
  {}
);
assert.equal(wrongMethod.status, 405, "Health endpoint must reject non-GET methods");

console.log("Worker health endpoint tests passed.");
