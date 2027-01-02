import assert from "node:assert/strict";
import { runAIWithRetry, runAIWithResearchFallback } from "../src/ai-runtime.mjs";

let calls = 0;
const recovered = await runAIWithRetry({ run: async () => {
  calls++;
  if (calls === 1) throw new Error("HTTP 503 service unavailable");
  return { response: "ok" };
}}, "test-model", { prompt: "test" }, { sleep: async () => {} });
assert.deepEqual(recovered, { response: "ok" });
assert.equal(calls, 2, "transient failures are retried once");

calls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  calls++;
  throw new Error("HTTP 400 invalid request schema");
}}, "test-model", {}, { sleep: async () => {} }));
assert.equal(calls, 1, "permanent request failures are not retried");

calls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  calls++;
  throw new Error("inference worker crashed");
}}, "test-model", {}, { attempts: 3, sleep: async () => {} }));
assert.equal(calls, 3, "unknown runtime failures use the bounded retry budget");

await assert.rejects(() => runAIWithRetry(null, "test-model", {}), /binding is unavailable/);
console.log("AI runtime resilience tests passed");

let capacityCalls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  capacityCalls++;
  throw new Error("3040: Capacity temporarily exceeded");
}}, "test-model", {}, { attempts: 3, delayMs: 0, sleep: async () => {} }));
assert.equal(capacityCalls, 3, "Workers AI capacity code 3040 is retried");

let accountLimitCalls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  accountLimitCalls++;
  throw new Error("3036: daily allocation exhausted");
}}, "test-model", {}, { attempts: 3, delayMs: 0, sleep: async () => {} }));
assert.equal(accountLimitCalls, 1, "Workers AI account quota code 3036 is not retried");
let accountLimitWithHttpCalls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  accountLimitWithHttpCalls++;
  throw new Error("HTTP 429 - 3036: You have used up your daily free allocation");
}}, "test-model", {}, { attempts: 3, delayMs: 0, sleep: async () => {} }));
assert.equal(accountLimitWithHttpCalls, 1, "HTTP 429 must not override non-retryable Workers AI daily allocation code 3036");
let bareAccountLimitCalls = 0;
await assert.rejects(() => runAIWithRetry({ run: async () => {
  bareAccountLimitCalls++;
  throw new Error("HTTP 429 - 3036");
}}, "test-model", {}, { attempts: 3, delayMs: 0, sleep: async () => {} }));
assert.equal(bareAccountLimitCalls, 1, "bare provider code 3036 with HTTP 429 is never retried");

let invalidModelCalls = 0;
await assert.rejects(() => runAIWithResearchFallback({ run: async () => {
  invalidModelCalls++;
  throw new Error("5007: No such model");
}}, "test-model", { messages: [{ role: "user", content: "test" }] }, {
  primaryAttempts: 1, fallbackAttempts: 1, sleep: async () => {}
}));
assert.equal(invalidModelCalls, 1, "invalid model code 5007 does not trigger fallback");
console.log("Workers AI internal-code retry tests passed");
