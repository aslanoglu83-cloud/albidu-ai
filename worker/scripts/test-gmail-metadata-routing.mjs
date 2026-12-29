import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const adapters = await readFile(new URL("../../integrations/src/provider-adapters.mjs", import.meta.url), "utf8");

const routeStart = worker.indexOf("const gmailMetadataIntent");
const routeEnd = worker.indexOf("const history = normalizeHistory", routeStart);
assert.ok(routeStart >= 0 && routeEnd > routeStart, "Gmail metadata route must exist before normal chat orchestration");
const route = worker.slice(routeStart, routeEnd);

assert.match(route, /provider_id === "google-workspace"/);
assert.match(route, /item\.status === "connected"/);
assert.match(route, /toolName: "integrations\.invoke"/);
assert.match(route, /invoke\("search_gmail",\s*\{\s*query: "in:anywhere",\s*limit: 3\s*\}\)/);
assert.match(route, /invoke\("get_gmail_message",\s*\{\s*messageId: item\.id\s*\}\)/);
assert.match(route, /header\("Subject"\)/);
assert.match(route, /header\("From"\)/);
assert.match(route, /header\("Date"\)/);
assert.match(route, /E-posta içerikleri açılmadı/);
assert.doesNotMatch(route, /send_gmail|delete_gmail|modify_gmail|format:\s*["']full["']/);

const gmailAdapter = adapters.slice(adapters.indexOf("export function createGoogleWorkspaceAdapter"), adapters.indexOf("export function createDropboxAdapter"));
assert.match(gmailAdapter, /format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date/);
assert.doesNotMatch(gmailAdapter, /format=full/);

console.log("Gmail metadata-only chat routing: 12 contract checks passed.");
