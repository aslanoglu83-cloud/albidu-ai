-- AlBiDu AI tenant-scoped RAG corpus and hybrid lexical retrieval.
-- This migration creates storage only; vector indexing is enabled separately
-- after the production Vectorize index and metadata indexes are provisioned.

CREATE TABLE IF NOT EXISTS rag_documents (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 title TEXT NOT NULL,
 source_name TEXT NOT NULL,
 source_type TEXT NOT NULL CHECK (source_type IN ('user_document','web','research','official')),
 source_url TEXT,
 source_date TEXT,
 language TEXT NOT NULL DEFAULT 'und',
 license_status TEXT NOT NULL CHECK (license_status IN ('owned','public_domain','licensed','user_attested')),
 content_hash TEXT NOT NULL,
 embedding_model TEXT NOT NULL DEFAULT '@cf/baai/bge-m3',
 chunking_version TEXT NOT NULL DEFAULT 'rag-chunk-v1',
 chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count BETWEEN 0 AND 100),
 status TEXT NOT NULL DEFAULT 'indexed' CHECK (status IN ('pending','indexed','failed','deleted')),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(user_id,content_hash)
);

CREATE INDEX IF NOT EXISTS rag_documents_user_updated_idx
 ON rag_documents(user_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS rag_documents_user_source_idx
 ON rag_documents(user_id,source_url);

CREATE TABLE IF NOT EXISTS rag_chunks (
 id TEXT PRIMARY KEY NOT NULL,
 document_id TEXT NOT NULL REFERENCES rag_documents(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,
 chunk_index INTEGER NOT NULL CHECK (chunk_index BETWEEN 0 AND 99),
 content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
 char_start INTEGER NOT NULL CHECK (char_start >= 0),
 char_end INTEGER NOT NULL CHECK (char_end >= char_start),
 content_hash TEXT NOT NULL,
 embedding_id TEXT,
 created_at TEXT NOT NULL,
 UNIQUE(document_id,chunk_index)
);

CREATE INDEX IF NOT EXISTS rag_chunks_user_document_idx
 ON rag_chunks(user_id,document_id,chunk_index);

CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks_fts USING fts5(
 chunk_id UNINDEXED,
 user_id UNINDEXED,
 document_id UNINDEXED,
 title,
 source_name,
 content,
 tokenize='unicode61 remove_diacritics 2'
);

CREATE TABLE IF NOT EXISTS rag_feedback (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 answer_id TEXT NOT NULL,
 type TEXT NOT NULL CHECK (type IN ('helpful','unhelpful','correction')),
 correction TEXT,
 created_at TEXT NOT NULL,
 CHECK ((type='correction' AND correction IS NOT NULL AND length(correction) BETWEEN 1 AND 2000)
     OR (type IN ('helpful','unhelpful') AND correction IS NULL))
);

CREATE INDEX IF NOT EXISTS rag_feedback_user_created_idx
 ON rag_feedback(user_id,created_at DESC);
