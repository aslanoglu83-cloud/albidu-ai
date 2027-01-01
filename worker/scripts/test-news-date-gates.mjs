import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("worker/src/index.js", "utf8");

assert.match(worker, /const isNewsRequest =\s*\/[\s\S]*?haber[\s\S]*?current events/i);
assert.match(worker, /topic: isNewsRequest \? "news" : "general"/);
assert.match(worker, /\.\.\.\(isNewsRequest \? \{ days: 2 \} : \{\}\)/);
assert.match(worker, /\$\{runtimeDateKey\} latest news/);
assert.match(worker, /source\.type !== "İnternet arama sonucu"/);
assert.match(worker, /publishedDate !== runtimeDateKey/);
assert.match(worker, /normalizeIstanbulDateKey\(source\.date\)/);
assert.match(worker, /if \(source\.isAcademic === true\) return false/);

const sampleNews = [
  { type: "İnternet arama sonucu", isAcademic: false, date: "2027-01-01" },
  { type: "İnternet arama sonucu", isAcademic: false, date: "2026-12-30" },
  { type: "İnternet arama sonucu", isAcademic: false, date: "Belirtilmemiş" },
  { type: "Crossref bibliyografik kaydı", isAcademic: true, date: "2027-01-01" },
  { type: "Ansiklopedi", isAcademic: false, date: "2027-01-01" }
];
const dateKey = "2027-01-01";
const eligible = sampleNews.filter(source =>
  source.isAcademic !== true &&
  source.type === "İnternet arama sonucu" &&
  /^\d{4}-\d{2}-\d{2}$/.test(String(source.date || "").slice(0, 10)) &&
  String(source.date).slice(0, 10) === dateKey
);
assert.equal(eligible.length, 1);
assert.equal(eligible[0].date, dateKey);

console.log("News date and source-type gate tests passed.");
