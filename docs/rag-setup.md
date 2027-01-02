# AlBiDu AI RAG setup and release gates

This runbook describes the tenant-scoped RAG service and staged release process. The document-management UI supports pasted text and UTF-8 TXT/Markdown/CSV/JSON plus PDF and DOCX text extraction, with a 100 KB file and 100,000 extracted-character limit. PDF extraction is limited to 20 pages and scanned-image OCR is not supported. DOCX extraction uses Mammoth. Explicit private-document questions can be grounded in retrieved passages when both `RAG_ENABLED=true` and `RAG_CHAT_ENABLED=true`; these flags remain false until staging validation. The full shared-corpus research workflow remains a separate release stage. This does not enable production RAG by itself.

## Architecture

- D1 stores document metadata, source permissions, chunk text, chunk hashes, and feedback.
- Cloudflare Workers AI @cf/baai/bge-m3 creates multilingual dense embeddings (1024 dimensions).
- Cloudflare Vectorize stores vectors. The user_id metadata index is mandatory: retrieval filters by the authenticated user's ID before returning candidates.
- D1 FTS5 supplies BM25 lexical retrieval. Reciprocal-rank fusion combines semantic and lexical candidates.
- Workers AI @cf/baai/bge-reranker-base reranks the fused candidates when available.
- Every returned chunk is reloaded from D1 with both user_id predicates and its document status checked. Vector metadata alone is never treated as authorization.
- Private-document chat answers fail closed if any [KB n] citation is invalid, absent, or if any sentence lacks a valid citation. This checks citation presence and ID validity, not semantic entailment; the labelled human-reviewed benchmark remains required.
- Documents are private to their uploader. The initial API does not fetch arbitrary URLs; source URLs are provenance metadata only. Uploaded content must be owned, public-domain, licensed, or explicitly attested by the uploader.

## Provision a non-production index first

Use the Wrangler version pinned by the repository and a Cloudflare account with the required Vectorize permissions.

~~~sh
npx wrangler vectorize create albidu-rag-staging --dimensions=1024 --metric=cosine
npx wrangler vectorize create-metadata-index albidu-rag-staging --property-name=user_id --type=string
~~~

Add the staging-only binding to the staging Wrangler configuration:

~~~toml
[[vectorize]]
binding = "RAG_VECTORIZE"
index_name = "albidu-rag-staging"
~~~

The metadata index must exist before inserting vectors. Do not point staging at the production index.

## D1 schema

Review the additive migration, then apply it to the dedicated staging D1 database first:

~~~sh
npx wrangler d1 migrations apply albidu-ai-staging-db --remote --config wrangler.staging.toml
~~~

Confirm the migration history and the rag_documents, rag_chunks, rag_chunks_fts, and rag_feedback objects before testing. Never apply this command to production as part of an ordinary code merge.

## Feature flags

Keep RAG_ENABLED unset/false until all of the following are verified in staging:
1. D1 migration is applied.
2. Vectorize index and user_id metadata index exist.
3. RAG_VECTORIZE points to the staging index.
4. Workers AI embedding and reranker response shapes are verified with live test vectors.
5. Two-user isolation tests pass, including attempts to search another user's chunk IDs.
6. Ingestion retry, duplicate document, re-index, partial failure and deletion cleanup tests pass.
7. 20 labelled questions achieve the agreed retrieval and citation thresholds.

Only then set RAG_ENABLED=true in staging. Production requires a separate index, production migration review, full E2E validation and explicit release approval.

## Operational limits

- One text document: at most 100,000 characters and 100 chunks.
- Chunk size: 1,800 characters with 220-character overlap.
- Search: at most 12 results, hybrid retrieval, reranking on by default.
- RAG actions are behind RAG_ENABLED and a per-user application rate-limit key.
- Admin bypasses AlBiDu's application quota only; Cloudflare model/index limits and charges still apply.
- No scanned-PDF OCR, URL crawler, shared public corpus, automated source licensing decision, or automatic weekly re-index scheduler is claimed complete by this foundation.
