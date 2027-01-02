import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const migration=await readFile(new URL("../../migrations/0003_rag_shared_corpus.sql",import.meta.url),"utf8");
for(const table of ["rag_source_registry","rag_shared_documents","rag_shared_chunks","rag_shared_chunks_fts"]) {
 assert.match(migration,new RegExp("CREATE (?:VIRTUAL )?TABLE IF NOT EXISTS "+table+"\\b"));
}
assert.match(migration,/license_status IN \('owned','public_domain','licensed'\)/);
assert.doesNotMatch(migration,/user_attested/);
assert.match(migration,/canonical_url LIKE 'https:\/\/%'/);
assert.match(migration,/enabled INTEGER NOT NULL DEFAULT 0 CHECK \(enabled IN \(0,1\)\)/);
assert.match(migration,/license_reference TEXT NOT NULL/);
assert.match(migration,/reviewed_by TEXT/);
assert.match(migration,/reviewed_at TEXT/);
assert.match(migration,/next_check_at TEXT/);
assert.match(migration,/etag TEXT/);
assert.match(migration,/last_modified TEXT/);
assert.match(migration,/UNIQUE\(source_url,content_hash\)/);
assert.match(migration,/REFERENCES rag_shared_documents\(id\) ON DELETE CASCADE/);
assert.match(migration,/CREATE VIRTUAL TABLE IF NOT EXISTS rag_shared_chunks_fts USING fts5/);
assert.doesNotMatch(migration,/user_id/);
console.log("ALBIDU_RAG_SHARED_SCHEMA_PASSED: isolated shared corpus, explicit license evidence, disabled-by-default source registry, provenance and update metadata.");
const audit=await readFile(new URL("../../.github/workflows/rag-infrastructure-audit.yml",import.meta.url),"utf8");
assert.match(audit,/name='0003_rag_shared_corpus\.sql'/);
for(const table of ["rag_shared_documents","rag_shared_chunks","rag_source_registry"]) assert.match(audit,new RegExp("FROM "+table+"\\b"));
assert.match(audit,/counts\.shared_documents > 0 && counts\.shared_chunks > 0/);
