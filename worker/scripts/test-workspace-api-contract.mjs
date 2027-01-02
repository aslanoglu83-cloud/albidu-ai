import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const store = readFileSync(new URL("../src/workspace-store.mjs", import.meta.url), "utf8");
const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

assert.match(worker, /workspaceAction === "workspace\.list"/);
assert.match(worker, /workspaceAction === "workspace\.save"/);
assert.match(worker, /workspaceAction === "workspace\.delete"/);
assert.match(worker, /listWorkspaceItems\(env\.DB, \{ userId: authenticatedUser\.id/);
assert.match(worker, /saveWorkspaceItem\(env\.DB, \{ userId: authenticatedUser\.id/);
assert.match(worker, /deleteWorkspaceItem\(env\.DB, \{[\s\S]*?userId: authenticatedUser\.id/);
assert.match(store, /WHERE user_id = \?/);
assert.match(store, /workspace_items\.user_id = excluded\.user_id/);
assert.match(html, /callWorkspaceApi\("workspace\.save"/);
assert.match(html, /callWorkspaceApi\("workspace\.list"/);
assert.match(html, /callWorkspaceApi\("workspace\.delete"/);
assert.match(html, /workspaceCloudLoadedUsers/);
assert.match(html, /sessionData\.session\?\.user\?\.id !== expectedUserId/);

console.log("WORKSPACE_API_CONTRACT_PASSED: authenticated ownership, D1 CRUD routing and browser cloud sync.");
