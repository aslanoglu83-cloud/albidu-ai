import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");
const frontend = readFileSync("index.html", "utf8");

const chatStart = worker.indexOf("const modelResult = await env.AI.run(MODEL, {");
assert.notEqual(chatStart, -1, "Normal chat must call the model");
const chatEnd = worker.indexOf("return sse(answer);", chatStart);
assert.notEqual(chatEnd, -1, "Normal chat must return the normalized SSE envelope");
const chatBlock = worker.slice(chatStart, chatEnd + "return sse(answer);".length);

assert.match(chatBlock, /stream:\s*false/);
assert.match(chatBlock, /const answer = extractAIAnswer\(modelResult\)/);
assert.match(chatBlock, /if\s*\(!answer\)/);
assert.match(chatBlock, /return sse\(answer\)/);

const sseStart = worker.indexOf("const sse = text =>");
assert.notEqual(sseStart, -1);
const sseBlock = worker.slice(sseStart, worker.indexOf("const sleep =", sseStart));
assert.match(sseBlock, /data:\s*\$\{JSON\.stringify\(\{ response: text \}\)\}/);
assert.match(sseBlock, /text\/event-stream; charset=utf-8/);

const readerStart = frontend.indexOf("async function readAssistantResponse");
assert.notEqual(readerStart, -1);
const readerBlock = frontend.slice(readerStart, frontend.indexOf("function renderAttachments", readerStart));
assert.match(readerBlock, /line\.startsWith\("data:"\)/);
assert.match(readerBlock, /extractText\(item\)/);

console.log("Chat response normalization: 8 assertions passed.");
