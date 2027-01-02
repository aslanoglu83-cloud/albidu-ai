import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");
const memoryLogStart = worker.indexOf('"PERSISTENT_MEMORY_STATUS"');
assert.notEqual(memoryLogStart, -1);
const memoryLog = worker.slice(memoryLogStart, worker.indexOf(");", memoryLogStart));
assert.doesNotMatch(memoryLog, /userId|authenticatedUser\.id/);

const catchStart = worker.lastIndexOf('"ALBIDU_WORKER_ERROR"');
assert.notEqual(catchStart, -1);
const catchBlock = worker.slice(catchStart, worker.indexOf("},\n\n  // Cloudflare Cron", catchStart));
assert.doesNotMatch(catchBlock, /error\?\.stack|error\?\.message\s*\|\|\s*error/);
assert.match(catchBlock, /type: errorType/);
assert.match(catchBlock, /hasMessage: Boolean\(error\?\.message\)/);
assert.match(catchBlock, /Tanı kodu: \$\{errorCode\}; aşama: \$\{failureStage\}/);
assert.match(catchBlock, /getAIUserFacingFailureMessage\(diagnostics\)/);
assert.match(catchBlock, /Bu hata nedeniyle AlBiDu kullanım kotası düşürülmemiştir/);
assert.doesNotMatch(catchBlock, /rawError|String\(error\?\.message/);

console.log("Worker diagnostic privacy: 6 assertions passed.");
