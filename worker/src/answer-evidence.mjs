const normalizeEvidenceText = value => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o")
  .replace(/ş/g, "s").replace(/ü/g, "u")
  .replace(/[^\p{L}\p{N}]+/gu, " ")
  .replace(/\s+/g, " ")
  .trim();

export const answerEvidenceSchema = {
  type: "object",
  properties: {
    claims: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: {
                sourceNumber: { type: "integer" },
                excerpt: { type: "string" }
              },
              required: ["sourceNumber", "excerpt"],
              additionalProperties: false
            }
          }
        },
        required: ["text", "evidence"],
        additionalProperties: false
      }
    },
    limitations: {
      type: "array",
      items: { type: "string" }
    }
  },
  required: ["claims", "limitations"],
  additionalProperties: false
};

export function validateAnswerEvidence(payload, sources) {
  const sourceList = Array.isArray(sources) ? sources : [];
  const inputClaims = Array.isArray(payload?.claims) ? payload.claims : [];
  const accepted = [];
  const rejected = [];

  for (const [index, claim] of inputClaims.entries()) {
    const text = String(claim?.text ?? "").trim().slice(0, 1200);
    const evidence = Array.isArray(claim?.evidence) ? claim.evidence : [];
    const validEvidence = [];
    const invalidEvidence = [];

    if (text.length < 8) {
      rejected.push({ index, reason: "empty_or_short_claim", text });
      continue;
    }

    for (const item of evidence) {
      const sourceNumber = Number(item?.sourceNumber);
      const excerpt = String(item?.excerpt ?? "").trim();
      if (!Number.isInteger(sourceNumber) || sourceNumber < 1 || sourceNumber > sourceList.length) {
        invalidEvidence.push({ reason: "invalid_source_number" });
        continue;
      }
      const source = sourceList[sourceNumber - 1];
      if (!source || ["irrelevant", "uncertain"].includes(String(source.relevanceCategory || ""))) {
        invalidEvidence.push({ reason: "source_not_relevant", sourceNumber });
        continue;
      }
      const normalizedExcerpt = normalizeEvidenceText(excerpt);
      const normalizedSource = normalizeEvidenceText(
        String(source.title || "") + " " + String(source.content || "")
      );
      if (normalizedExcerpt.length < 20 || !normalizedSource.includes(normalizedExcerpt)) {
        invalidEvidence.push({ reason: "excerpt_not_found_verbatim", sourceNumber });
        continue;
      }
      validEvidence.push({
        sourceNumber,
        excerpt,
        relevanceCategory: source.relevanceCategory || "unclassified"
      });
    }

    const sourceNumbers = [...new Set(validEvidence.map(item => item.sourceNumber))];
    if (!sourceNumbers.length) {
      rejected.push({
        index,
        reason: evidence.length ? "no_valid_source_excerpt" : "missing_evidence",
        text,
        invalidEvidence
      });
      continue;
    }

    accepted.push({
      text,
      sourceNumbers,
      evidence: validEvidence
    });
  }

  return {
    claims: accepted,
    rejectedClaims: rejected,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    limitations: Array.isArray(payload?.limitations)
      ? payload.limitations.filter(x => typeof x === "string").slice(0, 8)
      : []
  };
}
