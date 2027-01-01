import assert from "node:assert/strict";
import { classifyAIWorkerError } from "../src/ai-error-diagnostics.mjs";

assert.deepEqual(classifyAIWorkerError(new Error("HTTP 429 rate limit"), "research_final_inference"), { errorType: "service_or_runtime", errorCode: "UPSTREAM_RATE_LIMIT", providerStatus: 429 });
assert.equal(classifyAIWorkerError(new Error("HTTP 503 overloaded"), "research_final_inference").errorCode, "UPSTREAM_SERVER_ERROR");
assert.equal(classifyAIWorkerError(new Error("HTTP 403 forbidden"), "research_final_inference").errorCode, "UPSTREAM_AUTH_ERROR");
assert.equal(classifyAIWorkerError(new Error("socket timed out"), "research_final_inference").errorCode, "UPSTREAM_TIMEOUT");
assert.equal(classifyAIWorkerError(new Error("model unavailable"), "research_final_inference").errorCode, "AI_SERVICE_ERROR");
assert.equal(classifyAIWorkerError(new TypeError("fetch failed"), "request_setup").errorCode, "NETWORK_OR_RUNTIME_ERROR");
assert.equal(classifyAIWorkerError(new Error("HTTP 429"), "research_final_inference").providerStatus, 429);
console.log("AI worker error diagnostics tests passed");
