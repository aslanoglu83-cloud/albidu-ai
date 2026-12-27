import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const migration = await readFile(
  new URL("../supabase/migrations/20261227_conversation_history.sql", import.meta.url),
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
assert.match(loadBody, /yerel yedeği koru/);
assert.match(loadBody, /Bulut yüklemesi başarısızsa yerel yedeği koru/);

assert.match(migration, /create table if not exists public\.conversations/i);
assert.match(migration, /alter table public\.conversations enable row level security/i);
assert.match(migration, /user_id = auth\.uid\(\)/i);
assert.match(migration, /for insert to authenticated with check/i);
assert.match(migration, /for update to authenticated using/i);

console.log("CONVERSATION_PERSISTENCE_TESTS_PASSED: local-first backup, cloud merge, fallback and RLS");
