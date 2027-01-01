import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");

assert.match(
  worker,
  /new Intl\.DateTimeFormat\("tr-TR",\s*\{[\s\S]*?timeZone:\s*"Europe\/Istanbul"/,
  "Worker must provide a live Istanbul-local date and time"
);

const researchStart = worker.indexOf("const systemPrompt = `");
const researchEnd = worker.indexOf("const messages = [", researchStart);
assert.ok(researchStart >= 0 && researchEnd > researchStart, "Research system prompt must exist");
const researchPrompt = worker.slice(researchStart, researchEnd);

const normalStart = worker.indexOf("const normalSystemPrompt = `");
const normalEnd = worker.indexOf("// Normalize provider output", normalStart);
assert.ok(normalStart >= 0 && normalEnd > normalStart, "Normal chat system prompt must exist");
const normalPrompt = worker.slice(normalStart, normalEnd);

for (const [name, prompt] of [["research", researchPrompt], ["normal chat", normalPrompt]]) {
  assert.ok(prompt.includes("${runtimeDateContext}"), name + " prompt must include the live date context");
  assert.ok(prompt.includes("Europe/Istanbul"), name + " prompt must identify the timezone");
  assert.ok(prompt.includes("Ben Sen AlBiDu AI"), name + " prompt must explicitly prevent the incorrect self-introduction");
  assert.ok(prompt.includes("2024 sonuna kadar"), name + " prompt must prohibit unsupported stale cutoff claims");
  assert.ok(prompt.includes("güncel kaynak"), name + " prompt must require current sources for changing facts");
  assert.ok(prompt.includes("Türkçe"), name + " prompt must enforce Turkish response quality");
}

console.log("Assistant identity, Turkish quality, and live-date prompt policy tests passed.");

assert.ok(worker.includes("maxTokens: isCodeTask ? 6144 : 4096"), "Diagnostics must report the actual configured token budget");
