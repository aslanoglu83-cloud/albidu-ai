import assert from "node:assert/strict";
import { buildEvidenceAssessment } from "../worker/src/research-confidence.mjs";

const cases = [
  {
    name: "Kaynak yoksa destek yetersiz",
    sources: [],
    verification: [],
    expected: { level: "yetersiz", sourceCount: 0, directCount: 0, distinctHostCount: 0, verifiedDoiCount: 0 }
  },
  {
    name: "Tek doğrudan kaynak sınırlı destek",
    sources: [{ relevanceStatus: "direct", url: "https://journal.example.org/article" }],
    verification: [],
    expected: { level: "sınırlı kaynak desteği", sourceCount: 1, directCount: 1, distinctHostCount: 1 }
  },
  {
    name: "İki doğrudan kaynak ve iki alan adı orta çeşitlilik",
    sources: [
      { relevanceStatus: "direct", url: "https://journal-a.example/article" },
      { relevanceStatus: "direct", url: "https://journal-b.example/article" }
    ],
    verification: [],
    expected: { level: "orta düzey kaynak çeşitliliği", directCount: 2, distinctHostCount: 2 }
  },
  {
    name: "Üç doğrudan kaynak ve üç alan adı geniş çeşitlilik",
    sources: [
      { relevanceStatus: "direct", url: "https://a.example/article" },
      { relevanceStatus: "direct", url: "https://b.example/article" },
      { relevanceStatus: "direct", url: "https://c.example/article" }
    ],
    verification: [],
    expected: { level: "geniş kaynak çeşitliliği", directCount: 3, distinctHostCount: 3 }
  },
  {
    name: "Dolaylı kaynaklar doğrudan kaynak çeşitliliğini yapay biçimde artırmaz",
    sources: [
      { relevanceStatus: "direct", url: "https://direct.example/article" },
      { relevanceStatus: "indirect", url: "https://indirect-a.example/article" },
      { relevanceStatus: "indirect", url: "https://indirect-b.example/article" }
    ],
    verification: [],
    expected: { level: "sınırlı kaynak desteği", directCount: 1, distinctHostCount: 1 }
  },
  {
    name: "Alan adı çeşitliliği tek başına güçlü seviye oluşturmaz",
    sources: [
      { relevanceStatus: "indirect", url: "https://a.example/article" },
      { relevanceStatus: "indirect", url: "https://b.example/article" },
      { relevanceStatus: "indirect", url: "https://c.example/article" }
    ],
    verification: [],
    expected: { level: "yetersiz", directCount: 0, distinctHostCount: 3 }
  },
  {
    name: "DOI sayımı yalnızca kaynakçadaki doğrulanmış DOI ile eşleşir",
    sources: [
      { relevanceStatus: "direct", url: "https://a.example/article", doi: "10.1000/ABC" },
      { relevanceStatus: "direct", url: "https://b.example/article", doi: "10.1000/DEF" }
    ],
    verification: [
      { verified: true, doi: "https://doi.org/10.1000/abc" },
      { verified: true, doi: "10.1000/not-in-bibliography" }
    ],
    expected: { verifiedDoiCount: 1 }
  },
  {
    name: "Geçersiz URL alan adı çeşitliliğine eklenmez",
    sources: [{ relevanceStatus: "direct", url: "not-a-url" }],
    verification: [],
    expected: { distinctHostCount: 0, level: "sınırlı kaynak desteği" }
  }
];

for (const testCase of cases) {
  const actual = buildEvidenceAssessment(testCase.sources, testCase.verification);
  for (const [key, expected] of Object.entries(testCase.expected)) {
    assert.equal(actual[key], expected, testCase.name + " — " + key);
  }
  assert.match(actual.note, /doğruluk olasılığı değildir/);
  console.log("PASS " + testCase.name);
}
console.log("AlBiDu research confidence behavioral tests: " + cases.length + " passed.");
