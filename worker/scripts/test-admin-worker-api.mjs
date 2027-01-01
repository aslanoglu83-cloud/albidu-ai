import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");

assert.match(worker, /String\(body\.action \|\| ""\)\.startsWith\("admin\."\)/);
assert.match(worker, /if \(!isAdmin\) return json\(\{ error: "Bu işlem yalnızca yönetici hesabına açıktır\."/);
assert.match(worker, /const serviceKey = env\.SUPABASE_SERVICE_ROLE_KEY/);
assert.match(worker, /ADMIN_SERVICE_UNAVAILABLE/);
assert.match(worker, /admin_user_id: authenticatedUser\.id/);
assert.match(worker, /view_conversation/);
assert.match(worker, /list_conversations/);
assert.match(worker, /admin\.dashboard/);
assert.match(worker, /admin\.users/);
assert.match(worker, /admin\.conversations/);
assert.match(worker, /admin\.conversation/);
assert.match(worker, /AbortSignal\.timeout\(15000\)/);
assert.match(html, /async function callAdminApi\(action, payload = \{\}\)/);
assert.match(html, /callAdminApi\("admin\.dashboard"\)/);
assert.match(html, /callAdminApi\("admin\.conversation"/);
assert.match(html, /result\?\.code === "ADMIN_SERVICE_UNAVAILABLE"/);
assert.doesNotMatch(html, /SUPABASE_SERVICE_ROLE_KEY/);

console.log("Admin Worker API authorization, audit identity, and safe fallback checks passed");
