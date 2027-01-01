import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeIstanbulDateKey } from "../src/news-verification.mjs";

const worker = readFileSync("worker/src/index.js", "utf8");
assert.match(worker, /topic: isNewsRequest \? "news" : "general"/);
assert.match(worker, /\.\.\.\(isNewsRequest \? \{ days: 2 \} : \{\}\)/);
assert.match(worker, /\$\{runtimeDateKey\} latest news/);
assert.match(worker, /source\.type !== "İnternet arama sonucu"/);
assert.match(worker, /if \(!article\.publishedDate\) \{ relevanceStats\.newsPageDateMissing\+\+; return null; \}/);
assert.match(worker, /if \(article\.publishedDate !== runtimeDateKey\)/);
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
