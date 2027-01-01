import assert from "node:assert/strict";
import { runAIWithRetry } from "../src/ai-runtime.mjs";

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
