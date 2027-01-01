import assert from "node:assert/strict";
import { runAIWithResearchFallback } from "../src/ai-runtime.mjs";

const messages = [
  { role: "system", content: "SYSTEM: all verified research evidence is here" },
  { role: "user", content: "older conversation" },
  { role: "assistant", content: "older answer" },
  { role: "user", content: "latest research question" }
];

let calls = [];
const recovered = await runAIWithResearchFallback({
  async run(model, input) {
    calls.push(input);
    if (calls.length <= 2) throw new Error("HTTP 503 temporary capacity issue");
    return { response: "verified answer" };
  }
}, "@cf/openai/gpt-oss-20b", {
  messages, max_tokens: 4000, reasoning_effort: "low", stream: false
}, { primaryAttempts: 2, fallbackAttempts: 1, sleep: async () => {} });

assert.equal(recovered.response, "verified answer");
assert.equal(calls.length, 3);
assert.equal(calls[2].messages.length, 2);
assert.equal(calls[2].messages[0].content, messages[0].content);
assert.equal(calls[2].messages[1].content, messages[3].content);
assert.equal(calls[2].max_tokens, 2800);

let permanentCalls = 0;
await assert.rejects(() => runAIWithResearchFallback({
  async run() { permanentCalls++; throw new Error("HTTP 403 forbidden"); }
}, "model", { messages, max_tokens: 4000 }, { sleep: async () => {} }));
assert.equal(permanentCalls, 1);

let fallbackCalls = 0;
await assert.rejects(() => runAIWithResearchFallback({
  async run() { fallbackCalls++; throw new Error("HTTP 503 overloaded"); }
}, "model", { messages, max_tokens: 4000 }, { primaryAttempts: 1, fallbackAttempts: 1, sleep: async () => {} }));
assert.equal(fallbackCalls, 2);

const suppliedFallback = [
  { role: "system", content: "COMPACT: preserve [SOURCE 1] verified evidence only" },
  { role: "user", content: "latest question" }
];
let suppliedCalls = [];
const suppliedRecovery = await runAIWithResearchFallback({
  async run(model, input) {
    suppliedCalls.push(input);
    if (suppliedCalls.length === 1) throw new Error("HTTP 503 temporary capacity issue");
    return { response: "answer grounded in compact evidence" };
  }
}, "model", {
  messages,
  max_tokens: 4000
}, {
  primaryAttempts: 1,
  fallbackAttempts: 1,
  fallbackMessages: suppliedFallback,
  sleep: async () => {}
});
assert.equal(suppliedRecovery.response, "answer grounded in compact evidence");
assert.deepEqual(suppliedCalls[1].messages, suppliedFallback);
assert.equal(suppliedCalls[1].messages[0].content.includes("[SOURCE 1]"), true);
assert.equal(suppliedCalls[1].max_tokens, 2800);

console.log("AI research fallback tests passed");

let fallbackStatusError;
let statusCalls = 0;
try {
  await runAIWithResearchFallback({
    async run() {
      statusCalls++;
      if (statusCalls === 1) throw new Error("HTTP 503 temporary capacity issue");
      throw new Error("HTTP 400 invalid request");
    }
  }, "model", { messages, max_tokens: 4000 }, {
    primaryAttempts: 1,
    fallbackAttempts: 1,
    sleep: async () => {}
  });
} catch (error) {
  fallbackStatusError = error;
}
assert.equal(statusCalls, 2);
assert.equal(fallbackStatusError.message, "HTTP 503 temporary capacity issue");
assert.equal(fallbackStatusError.researchFallback.providerStatus, 400);
assert.equal(fallbackStatusError.researchFallback.providerInternalCode, null);
assert.equal(fallbackStatusError.researchFallback.errorName, "Error");
assert.equal(fallbackStatusError.researchFallback.errorShape.chain[0].messageClass, "invalid_request");
assert.equal(fallbackStatusError.researchFallback.errorShape.chain[0].messageLength, "HTTP 400 invalid request".length);
