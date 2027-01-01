import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const schemaMigration = await readFile(
  new URL("../supabase/migrations/20261226_user_tracking_admin.sql", import.meta.url),
  "utf8"
);

for (const helper of [
  "conversationCacheStorageKey",
  "readLocalConversationCache",
  "writeLocalConversationCache",
  "getConversationSaveStatus",
  "mergeConversationLists",
  "getLocalConversationsNeedingSync"
]) {
  assert.match(html, new RegExp("function " + helper + "\\("), helper + " must exist");
}

assert.match(html, /Sohbet ne buluta ne de cihaz yedeğine kaydedilebildi/);
assert.match(html, /Sohbet bu cihazda yedeklendi; buluta kaydedilemedi/);
assert.match(html, /Sohbet buluta kaydedildi; cihaz yedeği oluşturulamadı/);
assert.match(schemaMigration, /create table if not exists public\.conversations/i);
assert.match(schemaMigration, /alter table public\.conversations enable row level security/i);
assert.match(schemaMigration, /user_id = auth\.uid\(\)/i);
assert.match(schemaMigration, /for insert to authenticated with check/i);
assert.match(schemaMigration, /for update to authenticated using/i);

const saveStart = html.indexOf("async function saveConversation()");
const saveEnd = html.indexOf("function scheduleConversationSave()", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart);
const saveBody = html.slice(saveStart, saveEnd);
assert.ok(
  saveBody.indexOf("writeLocalConversationCache()") < saveBody.indexOf('.from("conversations")'),
  "Local backup must be written before cloud persistence"
);
assert.match(saveBody, /authSessionGeneration !== sessionGeneration/);

const loadStart = html.indexOf("async function loadConversations()");
const loadEnd = html.indexOf("function openConversation(", loadStart);
assert.ok(loadStart >= 0 && loadEnd > loadStart);
const loadBody = html.slice(loadStart, loadEnd);
assert.ok(
  loadBody.indexOf("readLocalConversationCache()") < loadBody.indexOf('.from("conversations")'),
  "Local history must be restored before cloud fetch"
);
assert.match(loadBody, /mergeConversationLists\(remoteItems, localItems\)/);
assert.match(loadBody, /getLocalConversationsNeedingSync\(remoteItems, localItems\)/);
assert.match(loadBody, /if \(error\) throw error/);
assert.match(loadBody, /cihazdaki /i);

// Execute the actual production helpers with an isolated localStorage mock.
const helperStart = html.indexOf("function conversationCacheStorageKey()");
const helperEnd = html.indexOf("function activeConversationStorageKey()", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart);
const store = new Map();
const sandbox = {
  currentUser: { id: "user-a" },
  conversations: [],
  conversationLocalSaveError: null,
  conversationCloudSaveError: null,
  localStorage: {
    getItem: key => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, value)
  },
  console
};
vm.runInNewContext(
  html.slice(helperStart, helperEnd) +
  "\nglobalThis.__helpers = { conversationCacheStorageKey, readLocalConversationCache, writeLocalConversationCache, getConversationSaveStatus, mergeConversationLists, getLocalConversationsNeedingSync };",
  sandbox
);
const h = sandbox.__helpers;

assert.equal(h.conversationCacheStorageKey(), "albidu_conversations_cache_v1_user-a");
sandbox.conversations = [{
  id: "c1",
  title: "User A chat",
  messages: [{ role: "user", content: "hello" }],
  created_at: "2027-01-01T09:00:00.000Z",
  updated_at: "2027-01-01T10:00:00.000Z"
}];
assert.equal(h.writeLocalConversationCache(), true);
assert.equal(h.readLocalConversationCache().length, 1);
assert.equal(h.readLocalConversationCache()[0].messages[0].content, "hello");

sandbox.currentUser = { id: "user-b" };
assert.equal(h.conversationCacheStorageKey(), "albidu_conversations_cache_v1_user-b");
assert.equal(h.readLocalConversationCache().length, 0, "A different account must not read user A's cache");

sandbox.currentUser = { id: "user-a" };
store.set(h.conversationCacheStorageKey(), JSON.stringify([
  { id: "valid", messages: [{ role: "user", content: "ok" }] },
  { id: "", messages: [] },
  { id: "invalid-role", messages: [{ role: "system", content: "no" }] }
]));
const sanitized = h.readLocalConversationCache();
assert.equal(sanitized.length, 1);
assert.equal(sanitized[0].id, "valid");
assert.deepEqual(Array.from(sanitized[0].messages, m => ({ role: m.role, content: m.content })), [
  { role: "user", content: "ok" }
]);

const remote = [
  { id: "same", title: "Cloud newer", messages: [], updated_at: "2027-01-01T10:00:00.000Z" },
  { id: "cloud-only", title: "Cloud only", messages: [], updated_at: "2027-01-01T09:00:00.000Z" },
  { id: "older-copy", title: "Cloud wins", messages: [], updated_at: "2027-01-01T08:00:00.000Z" }
];
const local = [
  { id: "same", title: "Local newer", messages: [], updated_at: "2027-01-01T11:00:00.000Z" },
  { id: "local-only", title: "Local only", messages: [], updated_at: "2027-01-01T07:00:00.000Z" },
  { id: "older-copy", title: "Local older", messages: [], updated_at: "2027-01-01T07:30:00.000Z" }
];
const merged = h.mergeConversationLists(remote, local);
assert.equal(merged.find(item => item.id === "same").title, "Local newer");
assert.equal(merged.find(item => item.id === "older-copy").title, "Cloud wins");
assert.equal(merged.find(item => item.id === "cloud-only").title, "Cloud only");
assert.equal(merged.find(item => item.id === "local-only").title, "Local only");
assert.deepEqual(
  Array.from(h.getLocalConversationsNeedingSync(remote, local), item => item.id).sort(),
  ["local-only", "same"]
);

sandbox.conversationCloudSaveError = "cloud down";
sandbox.conversationLocalSaveError = null;
assert.match(h.getConversationSaveStatus(), /bu cihazda yedeklendi/);
sandbox.conversationLocalSaveError = "storage full";
assert.match(h.getConversationSaveStatus(), /ne buluta ne de cihaz yedeğine/);
console.log("PASS account-isolated cache, sanitization, merge precedence, cloud resync and save-status tests");
console.log("CONVERSATION_PERSISTENCE_TESTS_PASSED");
