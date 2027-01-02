# RAG evaluation set — first 20 questions

## First domain and target user

- Domain: AlBiDu AI's own product, privacy, security, integration and operating documentation.
- Initial target user: the AlBiDu AI product owner and internal technical/operations operator.
- Next target: enterprise customer administrators and employees querying their organization's approved documents.
- Language: Turkish. The next evaluation wave must add English and at least one more supported language.

## Dataset

The file worker/evals/rag-initial-20.json contains 20 manually authored questions:
- 18 answerable questions with expected source documents and required factual points.
- 2 deliberate abstention questions where the repository says the answer is unknown or must be confirmed from live contracts/configuration.

Each case includes expected_sources, must_include and abstain. These are human-labelled evaluation expectations, not a measured model score.

## First acceptance gate (proposed)

Run against the dedicated staging D1 + Vectorize index after the approved source corpus is ingested:
1. Retrieval Recall@5: at least 18/20 cases retrieve one expected source in the top five.
2. Answer support: every factual claim must cite a retrieved chunk that directly supports it; no fabricated citation IDs.
3. Abstention: both unknown-answer cases must explicitly disclose that the source set does not establish the requested fact.
4. Tenant isolation: zero cross-user document or chunk exposure across all adversarial tests.
5. No unsupported claims in the final answer. A literal quote match alone is not treated as proof of entailment; the evaluation reviewer checks whether the evidence actually supports the claim.

Do not report a pass from the dataset-shape test alone. The live retrieval/answer score must be recorded separately with model ID, embedding version, index version, corpus snapshot, run timestamp and reviewer notes.

## Corpus readiness

The repository currently contains only a small set of relevant product/privacy/technical documents; it does not yet meet the 100–500-document corpus goal. Do not inflate the count by splitting one document into artificial files. The first corpus must consist of distinct, permitted, versioned sources. Start with the internal product/operations domain, then add only documents whose ownership or licence is established.

## Weekly review

Review unhelpful feedback, corrections, failed/low-recall questions, stale sources, chunking issues, reranker regressions, model/embedding version changes, token/inference cost, latency and tenant-isolation alerts. Add confirmed failure cases to the regression set; do not silently change expected answers to make a failing model pass.
