import assert from "node:assert/strict";
import { classifyResearchIntent, buildResearchSearchQuery } from "../worker/src/research-intent.mjs";

const cases = [
  ["Oğlumun adı ne?", false, "personal_memory"],
  ["Nasılsın?", false, "conversation"],
  ["Bana nasıl yardımcı olabilirsin?", false, "conversation"],
  ["Sana bir şey sorabilir miyim?", false, "conversation"],
  ["Biraz sohbet edelim mi?", false, "conversation"],
  ["Can you help me?", false, "conversation"],
  ["Senin adın ne?", false, "conversation"],
  ["Bugün İstanbul'da hava nasıl?", true, "fresh_or_high_impact"],
  ["2026 yılında Avrupa Merkez Bankası faiz kararı nedir?", true, "fresh_or_high_impact"],
  ["OpenAI'ın son duyuruları neler?", true, "fresh_or_high_impact"],
  ["Fotosentez nedir?", true, "factual_question"],
  ["Who is the current CEO of Microsoft?", true, "fresh_or_high_impact"],
  ["What is photosynthesis?", true, "factual_question"],
  ["¿Qué es la fotosíntesis?", true, "factual_question"],
  ["Was ist die Europäische Union?", true, "factual_question"],
  ["Qu'est-ce que le changement climatique?", true, "factual_question"],
  ["O que e inflamacao", true, "factual_question"],
  ["Che cos'e la fotosintesi", true, "factual_question"],
  ["Что такое фотосинтез", true, "factual_question"],
  ["什么是光合作用", true, "factual_question"],
  ["ما هو التمثيل الضوئي", true, "factual_question"],
  ["光合成とは何ですか", true, "factual_question"],
  ["광합성이란 무엇인가", true, "factual_question"],
  ["Lütfen bu metni İngilizceye çevir.", false, "creative_transformation"],
  ["Bana kısa bir e-posta yaz.", false, "creative_transformation"],
  ["Bir görsel oluşturabilir misin?", false, "creative_transformation"],
  ["Create an image for me?", false, "creative_transformation"],
  ["Akademik kaynaklarla fotosentezi araştır.", true, "explicit_research"],
  ["Kaynak kodu yazabilir misin?", false, "creative_transformation"],
  ["Compare current inflation in Türkiye and Germany.", true, "fresh_or_high_impact"],
  ["Enflasyon nedir?", true, "fresh_or_high_impact"],
  ["", false, "empty"]
];
for (const [query, expected, reason] of cases) {
  const actual = classifyResearchIntent(query);
  assert.equal(actual.shouldResearch, expected, query);
  assert.equal(actual.reason, reason, query);
}
const longQuery = "Birinci soru? İkinci soru ve karşılaştırma koşulları: Türkiye ve Almanya için 2026 verileri, kaynak tarihleri ve yöntem farklılıkları.";
const searchQuery = buildResearchSearchQuery(longQuery);
assert.ok(searchQuery.includes("İkinci soru"), "Do not truncate the query at the first sentence");
assert.ok(searchQuery.includes("Türkiye ve Almanya"), "Preserve jurisdiction and comparison constraints");
assert.equal(buildResearchSearchQuery("https://example.com kaynaklı güncel araştırma", 100).includes("https://"), false);
console.log("RESEARCH_INTENT_TESTS_PASSED: multilingual factual triggers, exclusions and full-query preservation");
