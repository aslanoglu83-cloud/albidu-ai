import assert from "node:assert/strict";
import { classifyAIWorkerError } from "../src/ai-error-diagnostics.mjs";

assert.deepEqual(classifyAIWorkerError(new Error("HTTP 429 rate limit"), "research_final_inference"), { errorType: "service_or_runtime", errorCode: "UPSTREAM_RATE_LIMIT", providerStatus: 429, fallbackProviderStatus: null });
assert.equal(classifyAIWorkerError(new Error("HTTP 503 overloaded"), "research_final_inference").errorCode, "UPSTREAM_SERVER_ERROR");
assert.equal(classifyAIWorkerError(new Error("HTTP 403 forbidden"), "research_final_inference").errorCode, "UPSTREAM_AUTH_ERROR");
assert.equal(classifyAIWorkerError(new Error("socket timed out"), "research_final_inference").errorCode, "UPSTREAM_TIMEOUT");
assert.equal(classifyAIWorkerError(new Error("model unavailable"), "research_final_inference").errorCode, "AI_SERVICE_ERROR");
assert.equal(classifyAIWorkerError(new TypeError("fetch failed"), "request_setup").errorCode, "NETWORK_OR_RUNTIME_ERROR");
assert.equal(classifyAIWorkerError(new Error("HTTP 429"), "research_final_inference").providerStatus, 429);
assert.equal(classifyAIWorkerError(new Error("HTTP 400 invalid request"), "research_final_inference").errorCode, "UPSTREAM_REQUEST_REJECTED");
assert.equal(classifyAIWorkerError(new Error("HTTP 413 payload too large"), "research_final_inference").errorCode, "UPSTREAM_REQUEST_REJECTED");
assert.equal(classifyAIWorkerError(new Error("HTTP 404 model not found"), "research_final_inference").errorCode, "UPSTREAM_MODEL_NOT_FOUND");
assert.deepEqual(
  classifyAIWorkerError(Object.assign(new Error("HTTP 503 overloaded"), {
    researchFallback: { providerStatus: 400, errorName: "Error" }
  }), "research_final_inference"),
  { errorType: "service_or_runtime", errorCode: "UPSTREAM_SERVER_ERROR", providerStatus: 503, fallbackProviderStatus: 400 }
);
console.log("AI worker error diagnostics tests passed");
