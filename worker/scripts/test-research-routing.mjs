import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("worker/src/index.js", "utf8");
const researchMatch = source.match(/const researchPattern\s*=\s*(\/[^;\n]+\/[a-z]*)\s*;/);
const integrationMatch = source.match(/const integrationIntentPattern\s*=\s*(\/[^;\n]+\/[a-z]*)\s*;/);
if (!researchMatch || !integrationMatch) {
  throw new Error("Research intent routing patterns could not be located.");
}
const researchPattern = new RegExp(researchMatch[1].slice(1, researchMatch[1].lastIndexOf("/")), researchMatch[1].slice(researchMatch[1].lastIndexOf("/") + 1));
const integrationPattern = new RegExp(integrationMatch[1].slice(1, integrationMatch[1].lastIndexOf("/")), integrationMatch[1].slice(integrationMatch[1].lastIndexOf("/") + 1));
const shouldResearch = text => researchPattern.test(text) && !integrationPattern.test(text);

const cases = [
  ["Gmail hesabımdaki son 3 e-postanın konu başlığını, gönderenini ve tarihini listele", false],
  ["Bu üç ürünü karşılaştır ve tablo yap", false],
  ["2026 satınalma bütçesini listele", false],
  ["Web'de 2026 yapay zekâ gelişmelerini araştır", true],
  ["Güncel haberleri araştır", true],
  ["Kaynakları doğrula ve kaynakça hazırla", true],
  ["GitHub depolarımı listele", false]
];
for (const [input, expected] of cases) {
  assert.equal(shouldResearch(input), expected, "Unexpected research routing for: " + input);
}
console.log("Research intent routing: " + cases.length + " cases passed.");
