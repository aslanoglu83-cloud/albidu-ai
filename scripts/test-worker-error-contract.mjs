import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const catchStart = worker.lastIndexOf("} catch (error) {");
assert.ok(catchStart >= 0, "Worker top-level catch block must exist");
const catchBody = worker.slice(catchStart, worker.indexOf("\n    }\n  },", catchStart));
assert.match(catchBody, /console\.error\(/, "Detailed diagnostics must remain in server logs");
assert.match(catchBody, /return json\(\{\s*error:/, "Unexpected failures must return structured JSON");
assert.match(catchBody, /\}, 500\)/, "Unexpected failures must use HTTP 500");
const responseBody = catchBody.slice(catchBody.indexOf("return json("));
assert.ok(responseBody.startsWith("return json("), "Catch block must return JSON error");
assert.equal(responseBody.includes("error?.message"), false, "Internal error message must not be returned to clients");
assert.equal(responseBody.includes("error?.stack"), false, "Internal stack trace must not be returned to clients");
assert.equal(responseBody.includes("return sse("), false, "Unexpected failures must not masquerade as successful SSE responses");

console.log("WORKER_ERROR_CONTRACT_TESTS_PASSED");
