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
- Migration 0003 has been applied and verified on staging only.
- Keep RAG flags false.
- Shared ingestion/retrieval service is implemented behind administrator-only API actions; `scope=shared` Vectorize metadata and FTS filtering are enforced.
- Shared service contract/lifecycle tests are in CI; full two-user private isolation and live benchmark remain release blockers.
- Do not apply this migration to production or enable shared retrieval until those tests and the live 50-question benchmark pass.


## Implemented staging service
The Worker exposes administrator-authenticated actions through the existing API dispatcher:
- `rag.shared.source.register`: add an HTTPS source with an explicit owned/public-domain/licensed reuse status and evidence reference. New sources remain disabled.
- `rag.shared.source.enable`: approve or disable a source and record administrator identity and review timestamp.
- `rag.shared.ingest`: accept administrator-supplied text for an enabled source, chunk it, embed it with `@cf/baai/bge-m3`, and index vectors tagged `scope=shared`.
- `rag.shared.search`: perform FTS5 BM25 + Vectorize retrieval and optional reranking. It currently remains administrator-only; customer chat integration is not enabled.
- `rag.shared.inventory`: list source and document metadata.
- `rag.shared.delete`: remove document chunks from D1/FTS and delete their vectors.

Search joins the source registry and requires `enabled=1` at lexical and final D1 hydration stages. Disabling a source suppresses its chunks from returned results even if stale vectors remain temporarily in Vectorize. Replacement ingestion stages new vectors before committing replacement D1 rows; old-vector cleanup occurs after the database commit and is reported if pending.

## Current limitations and release gate
- No web crawler or scheduled source fetcher is implemented. Ingestion is explicit administrator-supplied text; do not claim external sites are automatically collected.
- The source registry is empty. No external or internal documents have been ingested into the shared corpus.
- Shared search is an administrator diagnostic action, not yet wired into ordinary user chat.
- Two-user isolation, full live 50-question retrieval/answer benchmark, semantic claim entailment, scheduled refresh, and backup/restore E2E remain outstanding.
- RAG flags remain disabled and production is unchanged.
