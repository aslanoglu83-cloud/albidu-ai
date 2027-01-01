import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync("integrations/ui.js", "utf8");
const frontend = readFileSync("index.html", "utf8");
const worker = readFileSync("worker/src/index.js", "utf8");

assert.match(ui, /window\.albiduReadGitHubFileForChat\s*=\s*async function/);
assert.match(ui, /api\("integrations\.connections\.list"\)/);
assert.match(ui, /toolName:\s*"list_public_repositories"/);
assert.match(ui, /toolName:\s*"get_repository_file"/);
assert.match(ui, /file\.content\.replace\(\/\\s\/g/);
assert.match(ui, /bytes\.byteLength\s*>\s*262144/);
assert.match(ui, /TextDecoder\("utf-8",\s*\{\s*fatal:\s*true\s*\}\)/);

assert.match(frontend, /asksForGitHubFile/);
assert.match(frontend, /window\.albiduReadGitHubFileForChat\(prompt\)/);
assert.match(frontend, /chatTaskType\s*=\s*"code"/);
assert.match(frontend, /taskType:\s*chatTaskType/);
assert.match(frontend, /sourceContext,/);
assert.match(frontend, /content:\s*sourceFile\.content\.slice\(0,\s*64000\)/);
assert.doesNotMatch(frontend, /ALBIDU GITHUB READ-ONLY KAYNAK DOSYASI/);
assert.doesNotMatch(frontend, /currentMessages\[currentMessages\.length\s*-\s*2\]\.content\s*=\s*boundedPrompt/);

assert.match(worker, /MAX_GITHUB_SOURCE_CONTEXT_LENGTH\s*=\s*64000/);
assert.match(worker, /const requestedTaskType = safeText\(body\.taskType \|\| "general", 30\)/);
assert.match(worker, /const isCodeTask = requestedTaskType === "code"/);
assert.match(worker, /body\.sourceContext !== undefined/);
assert.match(worker, /content\.length > MAX_GITHUB_SOURCE_CONTEXT_LENGTH/);
assert.match(worker, /path\.split\("\/"\)\.some\(part => !part \|\| part === "\." \|\| part === "\.\."/);
assert.match(worker, /const codeReviewSystemPrompt =/);
assert.match(worker, /sourceContext\.content/);
assert.match(worker, /content: JSON\.stringify\(\{/);
assert.match(worker, /userRequest: message,/);
assert.match(worker, /sourceContext\s*$/m);
assert.match(worker, /reasoning_effort:\s*"low"/);
assert.match(worker, /max_tokens:\s*isCodeTask\s*\?\s*6144\s*:\s*4096/);
assert.match(worker, /temperature:\s*isCodeTask\s*\?\s*0\.2\s*:\s*0\.6/);

console.log("Chat GitHub source-context isolation: 24 assertions passed.");
