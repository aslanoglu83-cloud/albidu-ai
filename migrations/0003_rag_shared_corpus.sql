-- Shared, globally readable RAG corpus. Kept physically and logically
-- separate from per-user rag_documents/rag_chunks to prevent tenant leakage.
-- Only administrator-approved sources with explicit reuse permission belong here.

CREATE TABLE IF NOT EXISTS rag_source_registry (
 id TEXT PRIMARY KEY NOT NULL,
 source_name TEXT NOT NULL,
 canonical_url TEXT NOT NULL UNIQUE,
 allowed_host TEXT NOT NULL,
 source_type TEXT NOT NULL CHECK (source_type IN ('official','research','web')),
 license_status TEXT NOT NULL CHECK (license_status IN ('owned','public_domain','licensed')),
 license_reference TEXT NOT NULL,
 language TEXT NOT NULL DEFAULT 'und',
 enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
 reviewed_by TEXT,
 reviewed_at TEXT,
 next_check_at TEXT,
 last_checked_at TEXT,
 etag TEXT,
 last_modified TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 CHECK (length(source_name) BETWEEN 1 AND 160),
 CHECK (length(canonical_url) BETWEEN 9 AND 2048),
 CHECK (length(allowed_host) BETWEEN 1 AND 255),
 CHECK (length(license_reference) BETWEEN 1 AND 1000),
 CHECK (canonical_url LIKE 'https://%')
);

CREATE INDEX IF NOT EXISTS rag_source_registry_due_idx
 ON rag_source_registry(enabled,next_check_at);

CREATE TABLE IF NOT EXISTS rag_shared_documents (
 id TEXT PRIMARY KEY NOT NULL,
 source_registry_id TEXT REFERENCES rag_source_registry(id) ON DELETE RESTRICT,
 title TEXT NOT NULL,
 source_name TEXT NOT NULL,
 source_type TEXT NOT NULL CHECK (source_type IN ('official','research','web')),
 source_url TEXT NOT NULL,
 source_date TEXT,
 fetched_at TEXT NOT NULL,
 language TEXT NOT NULL DEFAULT 'und',
 license_status TEXT NOT NULL CHECK (license_status IN ('owned','public_domain','licensed')),
 license_reference TEXT NOT NULL,
 content_hash TEXT NOT NULL,
 etag TEXT,
 last_modified TEXT,
 embedding_model TEXT NOT NULL DEFAULT '@cf/baai/bge-m3',
 chunking_version TEXT NOT NULL DEFAULT 'rag-chunk-v1',
 chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count BETWEEN 0 AND 100),
 status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','indexed','failed','deleted')),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(source_url,content_hash)
);

CREATE INDEX IF NOT EXISTS rag_shared_documents_status_updated_idx
 ON rag_shared_documents(status,updated_at DESC);
CREATE INDEX IF NOT EXISTS rag_shared_documents_source_idx
 ON rag_shared_documents(source_registry_id,source_url);

CREATE TABLE IF NOT EXISTS rag_shared_chunks (
 id TEXT PRIMARY KEY NOT NULL,
 document_id TEXT NOT NULL REFERENCES rag_shared_documents(id) ON DELETE CASCADE,
 chunk_index INTEGER NOT NULL CHECK (chunk_index BETWEEN 0 AND 99),
 content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
 char_start INTEGER NOT NULL CHECK (char_start >= 0),
 char_end INTEGER NOT NULL CHECK (char_end >= char_start),
 content_hash TEXT NOT NULL,
 embedding_id TEXT NOT NULL,
 created_at TEXT NOT NULL,
 UNIQUE(document_id,chunk_index)
);

CREATE INDEX IF NOT EXISTS rag_shared_chunks_document_idx
 ON rag_shared_chunks(document_id,chunk_index);

CREATE VIRTUAL TABLE IF NOT EXISTS rag_shared_chunks_fts USING fts5(
 chunk_id UNINDEXED,
 document_id UNINDEXED,
 title,
 source_name,
 content,
 tokenize='unicode61 remove_diacritics 2'
);
