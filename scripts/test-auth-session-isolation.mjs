import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

assert.match(html, /let authSessionGeneration = 0;/, "session generation guard must exist");
assert.match(html, /if \(identityChanged\) \{[\s\S]*?authSessionGeneration \+= 1;[\s\S]*?clearTimeout\(conversationSaveTimer\)/, "identity changes must invalidate pending conversation timers");
assert.match(html, /currentUser\.id !== ownerId \|\| authSessionGeneration !== sessionGeneration/, "async persistence must verify both owner and session generation");
assert.match(html, /currentUser\?\.id !== ownerId \|\| authSessionGeneration !== sessionGeneration/, "scheduled saves must not run in a different session");
assert.match(html, /authSessionGeneration !== sessionGeneration \|\| currentUser\?\.id !== user\.id/, "account bootstrap must stop after a session switch");
assert.match(html, /pendingImageAttachments = \[\];[\s\S]*?renderAttachments\(\);/, "reference photos must be cleared when the signed-in account changes");
assert.match(html, /const requestSessionGeneration = authSessionGeneration;/, "chat requests must capture their originating session");
assert.ok(html.includes("if (!isCurrentRequestSession()) return;"), "stale chat requests must stop before mutating another session");
assert.ok(html.includes("if (isCurrentRequestSession()) {"), "stale request cleanup must not unlock a newer session request");
assert.ok(html.includes("if (!currentUser || currentUser.id !== ownerId || authSessionGeneration !== sessionGeneration) return;"), "notification polling must ignore stale account responses");

const saveStart = html.indexOf("async function saveConversation()");
const saveEnd = html.indexOf("function scheduleConversationSave()", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart, "conversation save functions must be present");
const saveBlock = html.slice(saveStart, saveEnd);
assert.match(saveBlock, /const sessionGeneration = authSessionGeneration;/, "conversation save must capture its originating session");
assert.match(saveBlock, /authSessionGeneration !== sessionGeneration/, "queued conversation writes must be invalidated after account switch");

console.log("PASS: auth session isolation guards are present");
