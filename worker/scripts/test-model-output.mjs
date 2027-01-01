import assert from "node:assert/strict";
import { extractAIAnswer } from "../src/model-output.mjs";

const cases = [
  {
    name: "OpenAI chat completion string",
    result: { choices: [{ message: { content: "Merhaba." } }] },
    expected: "Merhaba."
  },
  {
    name: "GPT-OSS structured text content object",
    result: { choices: [{ message: { content: { type: "text", text: "Yanıt hazır." } } }] },
    expected: "Yanıt hazır."
  },
  {
    name: "array of structured content parts",
    result: { choices: [{ message: { content: [{ type: "text", text: "Birinci." }, { type: "text", text: "İkinci." }] } }] },
    expected: "Birinci.\nİkinci."
  },
  {
    name: "nested provider data envelope",
    result: { result: { data: { choices: [{ message: { content: { value: "İç içe yanıt." } } }] } } },
    expected: "İç içe yanıt."
  },
  {
    name: "Responses API output content",
    result: { output: [{ type: "message", content: [{ type: "output_text", text: "Responses yanıtı." }] }] },
    expected: "Responses yanıtı."
  },
  {
    name: "refusal text",
    result: { choices: [{ message: { content: null, refusal: "Bu isteğe yardımcı olamam." } }] },
    expected: "Bu isteğe yardımcı olamam."
  }
];

for (const testCase of cases) {
  assert.equal(extractAIAnswer(testCase.result), testCase.expected, testCase.name);
}

// Internal reasoning must never be surfaced as the user-facing answer.
assert.equal(
  extractAIAnswer({ choices: [{ message: { content: null, reasoning: "private reasoning", reasoning_content: "private reasoning" } }] }),
  ""
);

// A truncated completion with no final text remains empty and is handled by
// the Worker error path; it must not expose reasoning or fabricate an answer.
assert.equal(
  extractAIAnswer({ choices: [{ finish_reason: "length", message: { content: null, reasoning: "private reasoning" } }] }),
  ""
);

// Circular provider objects must not crash extraction.
const circular = {};
circular.payload = circular;
assert.equal(extractAIAnswer({ choices: [{ message: { content: circular } }] }), "");

console.log("model-output regression tests passed");

// CI branch marker: keep regression coverage attached to the reviewed fix.

// Final CI validation marker.

// Final regression validation.
