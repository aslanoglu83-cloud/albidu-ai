# Shared RAG corpus — staging schema

This schema is deliberately separate from the private per-user RAG tables.

## Security boundary
- Private uploads remain in `rag_documents` / `rag_chunks`, keyed by `user_id`.
- Shared, administrator-approved source material is stored only in `rag_shared_documents` / `rag_shared_chunks`.
- Shared tables have no `user_id` column. They must never be used to store private uploads.
- The source registry is disabled by default (`enabled=0`). Adding a source does not authorize crawling or ingestion by itself.

## Source approval
Every source requires a canonical HTTPS URL, exact allowed host, source type, explicit license status, and a non-empty license reference. Only `owned`, `public_domain`, or `licensed` are accepted. `user_attested` is intentionally excluded from the global corpus. An administrator must review and enable a source after verifying reuse and redistribution terms.

## Provenance and refresh
Documents retain source URL/name/date, fetch timestamp, license evidence reference, content hash, ETag and Last-Modified. Registry records retain review metadata and next/last check timestamps. These fields support conditional refresh and auditable incremental re-indexing; no crawler is enabled by this schema alone.

## Deployment gate
- Apply migration 0003 to staging only after review.
- Keep RAG flags false.
- Add ingestion and retrieval services with explicit `scope=shared` Vectorize metadata and FTS filtering.
- Add tests for two-user private isolation, shared visibility, registry deny-by-default, license rejection, idempotency, update and delete.
- Do not apply this migration to production or enable shared retrieval until those tests and the live 50-question benchmark pass.
