import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20270101_user_memories.sql", "utf8");
const verification = readFileSync("supabase/tests/verify_persistent_memory.sql", "utf8");
const worker = readFileSync("worker/src/index.js", "utf8");

assert.match(migration, /create table if not exists public\.user_memories/i);
assert.match(migration, /user_id uuid not null references auth\.users\(id\) on delete cascade/i);
assert.match(migration, /memory_key text not null/i);
assert.match(migration, /memory_value text not null/i);
assert.match(migration, /create unique index if not exists user_memories_user_key_uidx/i);
assert.match(migration, /on public\.user_memories \(user_id, memory_key\)/i);
assert.match(migration, /enable row level security/i);
assert.match(migration, /using \(user_id = auth\.uid\(\)\)/i);
assert.match(migration, /with check \(user_id = auth\.uid\(\)\)/i);
assert.match(migration, /revoke all on public\.user_memories from public, anon/i);
assert.match(migration, /grant select, insert, update, delete on public\.user_memories to authenticated/i);
assert.match(worker, /rest\/v1\/user_memories/);
assert.match(worker, /on_conflict=user_id,memory_key/);
assert.match(verification, /user_memories RLS is not enabled/);
assert.match(verification, /user_memories unique upsert index is missing/);
assert.match(verification, /user_memories owner-only RLS policy is missing/);

console.log("Persistent memory schema and RLS contract: 16 assertions passed.");
