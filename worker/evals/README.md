# RAG evaluation set — first 50 questions

## First domain and target user

- Domain: AlBiDu AI's own product, privacy, security, integration and operating documentation.
- Initial target user: the AlBiDu AI product owner and internal technical/operations operator; next target is enterprise customer administrators and employees querying approved organizational documents.
- Language: Turkish. The next evaluation wave must add English and at least one more supported language.
- Dataset: `worker/evals/rag-initial-50.json`, 50 manually authored cases across six distinct repository source documents.

## Dataset composition

- 48 answerable questions with expected source documents and required factual points.
- 2 deliberate abstention questions where the repository does not establish the answer or requires confirmation from live contracts/configuration.
- Each case includes `expected_sources`, `must_include` and `abstain`.
- These are human-authored evaluation expectations, not a measured model score.

## First acceptance gate

Run against the dedicated staging D1 + Vectorize index after the approved source corpus is ingested:

1. Retrieval Recall@5: at least 45/50 cases retrieve one expected source in the top five.
2. Answer support: every factual claim must cite a retrieved chunk that directly supports it; no fabricated citation IDs.
3. Abstention: both unknown-answer cases must explicitly disclose that the source set does not establish the requested fact.
4. Tenant isolation: zero cross-user document or chunk exposure across all adversarial tests.
5. No unsupported claims in the final answer. A literal quote match alone is not proof of entailment; a human reviewer checks whether the evidence actually supports the claim.
6. Record model ID, embedding version, index version, corpus snapshot, run timestamp, latency, inference cost and reviewer notes.

Do not report a pass from the dataset-shape test alone. Live retrieval and answer scores must be recorded separately.

## Corpus readiness

The repository currently contains six distinct internal product/privacy/technical documents relevant to this initial domain; this is a seed corpus, not the 100–500-document target. Do not inflate the count by splitting one document into artificial files. Before indexing, confirm each source's ownership or licence and retain source URL, source date, language, permission and version metadata. Expand the corpus with additional distinct, permitted, versioned sources. Do not crawl arbitrary URLs or ingest third-party full text without a licence.

## Weekly review

Review unhelpful feedback, corrections, failed/low-recall questions, stale sources, chunking issues, reranker regressions, model/embedding version changes, inference cost, latency and tenant-isolation alerts. Add confirmed failure cases to the regression set; do not silently change expected answers to make a failing model pass.

[executed on device: DESKTOP-UANQ3JH (62d89306-3d35-4567-96f8-aecc1dbafc8a)]