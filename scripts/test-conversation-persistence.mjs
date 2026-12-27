import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const schemaMigration = await readFile(
  new URL("../supabase/migrations/20261226_user_tracking_admin.sql", import.meta.url),
  "utf8"
);

assert.match(html, /function conversationCacheStorageKey\(\)/);
assert.match(html, /function readLocalConversationCache\(\)/);
assert.match(html, /function writeLocalConversationCache\(\)/);
assert.match(html, /function getConversationSaveStatus\(\)/);
assert.match(html, /Sohbet ne buluta ne de cihaz yedeğine kaydedilebildi/);
assert.match(html, /Sohbet buluta kaydedildi; cihaz yedeği oluşturulamadı/);
assert.match(html, /localBackupSaved = writeLocalConversationCache\(\)/);
assert.match(html, /function mergeConversationLists\(remoteItems, localItems\)/);
assert.match(html, /function getLocalConversationsNeedingSync\(remoteItems, localItems\)/);

const saveStart = html.indexOf("async function saveConversation()");
const saveEnd = html.indexOf("function scheduleConversationSave()", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart);
const saveBody = html.slice(saveStart, saveEnd);
assert.ok(
  saveBody.indexOf("writeLocalConversationCache();") <
  saveBody.indexOf('.from("conversations")'),
  "Local backup must be written before cloud persistence"
);

const loadStart = html.indexOf("async function loadConversations()");
const loadEnd = html.indexOf("function openConversation(", loadStart);
assert.ok(loadStart >= 0 && loadEnd > loadStart);
const loadBody = html.slice(loadStart, loadEnd);
assert.ok(
  loadBody.indexOf("readLocalConversationCache()") <
  loadBody.indexOf('.from("conversations")'),
  "Local history must be restored before cloud fetch"
);
assert.match(loadBody, /conversations = localItems;/);
assert.match(loadBody, /mergeConversationLists\(remoteItems, localItems\)/);
assert.match(loadBody, /getLocalConversationsNeedingSync\(remoteItems, localItems\)/);

assert.match(schemaMigration, /create table if not exists public\.conversations/i);
assert.match(schemaMigration, /alter table public\.conversations enable row level security/i);
assert.match(schemaMigration, /user_id = auth\.uid\(\)/i);
assert.match(schemaMigration, /for insert to authenticated with check/i);
assert.match(schemaMigration, /for update to authenticated using/i);

// Run the actual pure merge/sync helpers from index.html against conflict fixtures.
const helperStart = html.indexOf("function mergeConversationLists(");
const helperEnd = html.indexOf("function activeConversationStorageKey(", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart);
const sandbox = {};
vm.runInNewContext(
  html.slice(helperStart, helperEnd) +
  "\nglobalThis.__helpers = { mergeConversationLists, getLocalConversationsNeedingSync };",
  sandbox
);
const { mergeConversationLists, getLocalConversationsNeedingSync } = sandbox.__helpers;

const remote = [
  { id:"same", title:"Cloud newer", messages:[], updated_at:"2026-12-27T10:00:00.000Z" },
  { id:"cloud-only", title:"Cloud only", messages:[], updated_at:"2026-12-27T09:00:00.000Z" }
];
const local = [
  { id:"same", title:"Local newer", messages:[], updated_at:"2026-12-27T11:00:00.000Z" },
  { id:"local-only", title:"Local only", messages:[], updated_at:"2026-12-27T08:00:00.000Z" },
  { id:"older-copy", title:"Local older", messages:[], updated_at:"2026-12-27T07:00:00.000Z" }
];
const remoteWithOlder = [
  ...remote,
  { id:"older-copy", title:"Cloud newer", messages:[], updated_at:"2026-12-27T08:00:00.000Z" }
];
const merged = mergeConversationLists(remoteWithOlder, local);
assert.equal(merged.find(item => item.id === "same").title, "Local newer");
assert.equal(merged.find(item => item.id === "older-copy").title, "Cloud newer");
assert.equal(merged.find(item => item.id === "cloud-only").title, "Cloud only");

const syncIds = getLocalConversationsNeedingSync(remoteWithOlder, local).map(item => item.id).sort();
assert.deepEqual(syncIds, ["local-only", "same"]);
console.log("PASS actual merge/sync helpers: newer local, newer cloud, cloud-only and local-only records");
console.log("CONVERSATION_PERSISTENCE_TESTS_PASSED");
