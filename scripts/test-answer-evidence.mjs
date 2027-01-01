import assert from "node:assert/strict";
import { validateAnswerEvidence, answerEvidenceSchema } from "../worker/src/answer-evidence.mjs";

assert.equal(answerEvidenceSchema.type, "object");
const sources = [
  {
    title: "Inflation report",
    content: "Türkiye annual consumer price inflation was 64.8 percent in 2023.",
    relevanceCategory: "direct"
  },
  {
    title: "Economic overview",
    content: "The report describes household price pressures and monetary policy.",
    relevanceCategory: "indirect"
  },
  {
    title: "Unrelated travel page",
    content: "A beautiful beach destination with hotels and restaurants.",
    relevanceCategory: "irrelevant"
  }
];

const result = validateAnswerEvidence({
  claims: [
    {
      text: "Türkiye yıllık tüketici enflasyonu 2023 yılında yüzde 64,8 oldu.",
      evidence: [{ sourceNumber: 1, excerpt: "Türkiye annual consumer price inflation was 64.8 percent in 2023." }]
    },
    {
      text: "Bu iddia kaynakta yok.",
      evidence: [{ sourceNumber: 1, excerpt: "The government reduced inflation to zero in 2023." }]
    },
    {
      text: "Geçersiz kaynak numarası.",
      evidence: [{ sourceNumber: 9, excerpt: "Türkiye annual consumer price inflation was 64.8 percent in 2023." }]
    },
    {
      text: "İlgisiz kaynağa dayalı iddia.",
      evidence: [{ sourceNumber: 3, excerpt: "A beautiful beach destination with hotels and restaurants." }]
    },
    {
      text: "Kanıtsız iddia."
    },
    {
      text: "Dolaylı desteklenen açıklama.",
      evidence: [{ sourceNumber: 2, excerpt: "household price pressures and monetary policy" }]
    }
  ],
  limitations: ["Veri dönemi sınırlı."]
}, sources);

assert.equal(result.acceptedCount, 2);
assert.equal(result.rejectedCount, 4);
assert.deepEqual(result.claims[0].sourceNumbers, [1]);
assert.deepEqual(result.claims[1].sourceNumbers, [2]);
assert.equal(result.rejectedClaims[0].reason, "no_valid_source_excerpt");
assert.equal(result.rejectedClaims[1].reason, "no_valid_source_excerpt");
assert.equal(result.rejectedClaims[2].reason, "no_valid_source_excerpt");
assert.equal(result.rejectedClaims[3].reason, "missing_evidence");
assert.equal(result.limitations[0], "Veri dönemi sınırlı.");

const unicode = validateAnswerEvidence({
  claims: [{
    text: "İstanbul nüfusu için örnek iddia.",
    evidence: [{ sourceNumber: 1, excerpt: "TÜRKİYE annual consumer price inflation was 64.8 percent in 2023" }]
  }]
}, sources);
assert.equal(unicode.acceptedCount, 1, "Turkish case and diacritics should normalize safely");

console.log("ANSWER_EVIDENCE_TESTS_PASSED: exact excerpt, source bounds, relevance and abstention");
