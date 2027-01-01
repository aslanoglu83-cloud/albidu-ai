import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildNewsFollowupQueries, buildNewsSearchQueries, normalizeIstanbulDateKey } from "../src/news-verification.mjs";

const worker = readFileSync("worker/src/index.js", "utf8");
assert.match(worker, /topic: isNewsRequest \? "news" : "general"/);
assert.match(worker, /Promise\.allSettled\(queries\.map/);
assert.match(worker, /max_results: isNewsRequest \? 10 : 20/);
assert.match(worker, /relevanceStats\.newsUniqueCandidates = results\.length/);
assert.match(worker, /\.\.\.\(isNewsRequest \? \{ days: 2 \} : \{\}\)/);
assert.match(worker, /buildNewsSearchQueries\(baseSearchQuery, runtimeDateKey\)/);
assert.match(worker, /source\.type !== "İnternet arama sonucu"/);
assert.match(worker, /include_raw_content: "markdown"/);
assert.match(worker, /buildNewsFallbackEvidence\(source, runtimeDateKey\)/);
assert.match(worker, /article\.publishedDate === runtimeDateKey/);
assert.match(worker, /article\.publishedDate && article\.publishedDate !== runtimeDateKey/);
assert.match(worker, /relevanceStats\.newsDateIncluded\+\+/);
assert.match(worker, /if \(!searchDate\) relevanceStats\.newsDateMissing\+\+/);
assert.match(worker, /if \(source\.isAcademic === true\) return false/);
assert.match(worker, /Arama sağlayıcısında yayın tarihi eksik\/okunamayan/);
assert.match(worker, /Arama sağlayıcısı tarihi bugünün İstanbul tarihinden farklı/);
assert.doesNotMatch(worker, /if \(!searchDate \|\| searchDate !== runtimeDateKey\) \{/);

const sampleNews = [
  { type: "İnternet arama sonucu", isAcademic: false, date: "2027-01-01" },
  { type: "İnternet arama sonucu", isAcademic: false, date: "Belirtilmemiş" },
  { type: "İnternet arama sonucu", isAcademic: false, date: "" },
  { type: "İnternet arama sonucu", isAcademic: false, date: "2026-12-30" },
  { type: "Crossref bibliyografik kaydı", isAcademic: true, date: "2027-01-01" },
  { type: "Ansiklopedi", isAcademic: false, date: "2027-01-01" }
];
const candidates = sampleNews.filter(source =>
  source.isAcademic !== true && source.type === "İnternet arama sonucu"
);
assert.equal(candidates.length, 4);
assert.equal(candidates.filter(source => !normalizeIstanbulDateKey(source.date)).length, 2);
assert.equal(candidates.filter(source => normalizeIstanbulDateKey(source.date) === "2027-01-01").length, 1);

const pageDates = ["2027-01-01", "", "2026-12-31"];
const verifiedPages = pageDates.filter(date => normalizeIstanbulDateKey(date) === "2027-01-01");
assert.equal(verifiedPages.length, 1, "Only a publisher page with an explicit same-day date passes");

console.log("News candidate retrieval and publisher-page date gate tests passed.");

const querySet = buildNewsSearchQueries("Bugün Türkiye ve dünyadaki önemli gelişmeler", "2027-01-01");
assert.equal(querySet.length, 3, "News retrieval uses topic, Turkey, and world queries");
assert.match(querySet[0], /2027-01-01 latest news/);
assert.match(querySet[1], /Türkiye gündem/);
assert.match(querySet[2], /world international news/);
assert.equal(buildNewsSearchQueries("haberler", "not-a-date").length, 0);
assert.equal(new Set(querySet.map(x => x.toLowerCase())).size, 3);

const followups = buildNewsFollowupQueries([{ title: "Türkiye merkezli önemli gelişmenin başlığı" }, { title: "Türkiye merkezli önemli gelişmenin başlığı" }, { title: "International event headline with sufficient detail" }], "2027-01-01", 4);
assert.equal(followups.length, 2, "Follow-up queries deduplicate identical lead titles");
assert.match(followups[0], /2027-01-01 independent coverage/);
assert.equal(buildNewsFollowupQueries([{ title: "A valid headline for followup search" }], "invalid").length, 0);


import { validateNewsAnswer } from "../src/news-verification.mjs";
const baseText = Array.from({ length: 60 }, (_, i) => { let n = i; let suffix = ""; do { suffix = String.fromCharCode(97 + (n % 26)) + suffix; n = Math.floor(n / 26) - 1; } while (n >= 0); return "unique" + suffix; }).join(" ");
const duplicateSources = [
  { contentVerified: true, publisherDomain: "publisher-one.example", content: baseText },
  { contentVerified: true, publisherDomain: "publisher-two.example", content: baseText }
];
const duplicateValidation = validateNewsAnswer("1. Example claim [1] [2]", duplicateSources);
assert.equal(duplicateValidation.ok, false, "Different domains carrying identical article text are not independent");
assert.equal(duplicateValidation.failures[0].independentPublishers, 1);
