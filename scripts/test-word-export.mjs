import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");

assert.match(html, /answer-word-export-btn/, "Assistant responses must expose Word export");
assert.match(html, /wordButton\.textContent = "↓ Word olarak indir \.docx"/, "Word export action must identify DOCX format");
assert.match(html, /async function loadDocxLibrary\(\)/, "DOCX library loader must exist");
assert.ok(html.includes("https://cdn.jsdelivr.net/npm/docx@9.24.0/dist/index.iife.js"), "Use a pinned browser DOCX build");
assert.match(html, /async function exportTextDocx\(content\)/, "DOCX export function must exist");
assert.match(html, /new docx\.Document\(/, "Export must construct a Word document");
assert.match(html, /docx\.Packer\.toBlob\(wordDocument\)/, "Export must create a DOCX Blob in the browser");
assert.match(html, /link\.download = "AlBiDu-AI-cikti\.docx"/, "Export must download a .docx file");
assert.match(html, /sourceLines\.slice\(0, maxLines\)/, "Word export must cap document line count");
assert.match(html, /String\(rawLine \|\| ""\)\.slice\(0, 3000\)/, "Word export must cap paragraph length");
assert.match(html, /await exportTextDocx\(content\)/, "Word export button must invoke the DOCX export");

console.log("Word DOCX export safety contract: 11 assertions passed.");
