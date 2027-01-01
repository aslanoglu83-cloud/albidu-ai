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
}, { primaryAttempts: 1, fallbackAttempts: 1, sleep: async () => {} });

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
console.log("AI research fallback tests passed");
