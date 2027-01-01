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
assert.match(frontend, /ALBIDU GITHUB READ-ONLY KAYNAK DOSYASI/);
assert.match(worker, /requestedTaskType\s*===\s*"code"/);
assert.match(worker, /!isCodeTask\s*&&\s*Boolean\(userIntentMessage\)/);
assert.match(worker, /KOD İNCELEME GÖREVİ/);
assert.match(worker, /Bu görev için web\/akademik kaynakça veya DOI üretme/);

console.log("Chat GitHub read-only context bridge: 16 assertions passed.");
