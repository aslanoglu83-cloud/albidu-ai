import assert from "node:assert/strict";
import { buildResearchSearchQuery, isResearchRequest } from "../src/research-intent.mjs";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");
assert.match(worker, /isResearchRequest\(userIntentMessage\)/);
assert.match(worker, /buildResearchSearchQuery\(userIntentMessage \|\| message\)/);

const greeting = "Merhaba AlBiDu AI. Bugün nasılsın? Bana kendi adını, güncel tarihi ve hangi konularda yardımcı olabileceğini kısaca anlat. Ayrıca cevabını eksiksiz oluştur.";
assert.equal(isResearchRequest(greeting), false, "Assistant greeting/date questions must not launch research");
assert.equal(isResearchRequest("Bugün nasılsın?"), false);
assert.equal(isResearchRequest("Bana güncel tarihi söyle."), false);
assert.equal(isResearchRequest("Türkiye'de 2027 asgari ücret gelişmelerini araştır."), true);
assert.equal(isResearchRequest("İstanbul'daki güncel kira fiyatlarını karşılaştır."), true);
assert.equal(isResearchRequest("Bugünkü Türkiye gündem haberlerini getir."), true);
assert.equal(isResearchRequest("Akademik literatür taraması yap: yapay zekâ güvenliği."), true);
assert.equal(isResearchRequest("Merhaba, AlBiDu AI hangi konularda yardımcı olur?"), false);

const query = buildResearchSearchQuery("Merhaba. Türkiye'de 2027 asgari ücret gelişmelerini araştır. Kaynakları da göster.");
assert.match(query, /Türkiye'de 2027 asgari ücret gelişmelerini araştır/);
assert.match(query, /Kaynakları da göster/);
assert.doesNotMatch(query, /^Merhaba/i);
assert.equal(buildResearchSearchQuery("Selam!"), "");

console.log("Research intent routing and complete-query regression tests passed.");
