import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const catchStart = worker.lastIndexOf("} catch (error) {");
assert.ok(catchStart >= 0, "Worker top-level catch block must exist");
const catchBody = worker.slice(catchStart, worker.indexOf("\n    }\n  },", catchStart));
assert.match(catchBody, /console\.error\(/, "Detailed diagnostics must remain in server logs");
assert.match(catchBody, /return json\(\{\s*error:/, "Unexpected failures must return structured JSON");
assert.match(catchBody, /\}, 500\)/, "Unexpected failures must use HTTP 500");
assert.doesNotMatch(catchBody, /error\?\.message|error\.message|error\?\.stack/, "Internal error details must not be returned to clients");
assert.doesNotMatch(catchBody, /return sse\(/, "Unexpected failures must not masquerade as successful SSE responses");

console.log("WORKER_ERROR_CONTRACT_TESTS_PASSED");
