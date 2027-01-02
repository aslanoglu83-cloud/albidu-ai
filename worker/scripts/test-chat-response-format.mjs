import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractAIAnswer } from "../src/model-output.mjs";

const worker = readFileSync("worker/src/index.js", "utf8");
const frontend = readFileSync("index.html", "utf8");
const helper = readFileSync("worker/src/model-output.mjs", "utf8");

const chatStart = worker.indexOf("const modelResult = await env.AI.run(MODEL, {");
assert.notEqual(chatStart, -1, "Normal chat must call the model");
const chatEnd = worker.indexOf("return sse(groundedAnswer);", chatStart);
assert.notEqual(chatEnd, -1, "Normal chat must return the normalized SSE envelope");
const chatBlock = worker.slice(chatStart, chatEnd + "return sse(groundedAnswer);".length);

assert.ok(chatBlock.includes("stream: false"));
assert.ok(chatBlock.includes('reasoning_effort: "low"'));
assert.match(chatBlock, /max_tokens:\s*isCodeTask\s*\?\s*6144\s*:\s*4096/);
assert.ok(chatBlock.includes("const answer = extractAIAnswer(modelResult)"));
assert.ok(chatBlock.includes("if (!answer)"));
assert.ok(chatBlock.includes("return sse(groundedAnswer)"));
assert.ok(chatBlock.includes("validatePrivateKnowledgeCitations(answer,privateKnowledgeResults)"));
assert.ok(worker.includes('import { extractAIAnswer } from "./model-output.mjs"'));
assert.ok(worker.includes("const describeAIResultShape = result =>"));
assert.ok(worker.includes("outputItemTypes:"));
assert.ok(worker.includes("Never log model content"));
assert.ok(helper.includes("result?.output"));

const fixtures = [
  [{ choices: [{ message: { role: "assistant", content: "Chat Completions yanıtı" } }] }, "Chat Completions yanıtı"],
  [{ response: "Workers AI legacy yanıtı" }, "Workers AI legacy yanıtı"],
  [{ output_text: "Responses API output_text" }, "Responses API output_text"],
  [{ output: [{ type: "message", content: [{ type: "output_text", text: "Responses API output dizisi" }] }] }, "Responses API output dizisi"],
  [{ choices: [{ message: { content: [{ type: "text", text: "Yapılandırılmış içerik" }] } }] }, "Yapılandırılmış içerik"],
  [{ result: { response: "İç içe sağlayıcı yanıtı" } }, "İç içe sağlayıcı yanıtı"],
  [{ data: { choices: [{ message: { content: "İç içe data.choices yanıtı" } }] } }, "İç içe data.choices yanıtı"],
  [{ result: { data: { response: "İç içe result.data yanıtı" } } }, "İç içe result.data yanıtı"],
  [{ candidates: [{ content: { parts: [{ text: "İç içe candidates yanıtı" }] } }] }, "İç içe candidates yanıtı"],
  [{ choices: [{ message: { content: null, reasoning_content: "Gizli akıl yürütme" } }] }, ""],
  [null, ""],
  [{ choices: [{ message: { content: "" } }] }, ""]
];
for (const [input, expected] of fixtures) {
  assert.equal(extractAIAnswer(input), expected);
}

const sseStart = worker.indexOf("const sse = text =>");
assert.notEqual(sseStart, -1);
const sseBlock = worker.slice(sseStart, worker.indexOf("const sleep =", sseStart));
assert.ok(sseBlock.includes("JSON.stringify({ response: text })"));
assert.ok(sseBlock.includes("text/event-stream; charset=utf-8"));

const readerStart = frontend.indexOf("async function readAssistantResponse");
assert.notEqual(readerStart, -1);
const readerBlock = frontend.slice(readerStart, frontend.indexOf("function renderAttachments", readerStart));
assert.ok(readerBlock.includes('line.startsWith("data:")'));
assert.ok(readerBlock.includes("extractText(item)"));

console.log("Chat response normalization: 9 fixtures and contract assertions passed.");
