import assert from "node:assert/strict";
import {
  normalizeIstanbulDateKey, getSafeNewsUrl, getPublisherDomain,
  extractArticleText, fetchNewsArticle, validateNewsAnswer
} from "../src/news-verification.mjs";

assert.equal(normalizeIstanbulDateKey("2027-01-01"), "2027-01-01");
assert.equal(normalizeIstanbulDateKey("2026-12-31T22:30:00Z"), "2027-01-01");
assert.equal(normalizeIstanbulDateKey("2026-12-31T20:59:59Z"), "2026-12-31");
assert.equal(normalizeIstanbulDateKey("bad-date"), "");
assert.equal(normalizeIstanbulDateKey("2027-01"), "");
assert.equal(normalizeIstanbulDateKey("2027-02-30"), "");

assert.equal(getSafeNewsUrl("https://news.example.org/story").hostname, "news.example.org");
assert.equal(getSafeNewsUrl("http://news.example.org/story"), null);
assert.equal(getSafeNewsUrl("https://127.0.0.1/story"), null);
assert.equal(getSafeNewsUrl("https://localhost/story"), null);
assert.equal(getSafeNewsUrl("https://localhost./story"), null);
assert.equal(getSafeNewsUrl("https://user:pass@news.example.org/story"), null);
assert.equal(getSafeNewsUrl("https://news.example.org:8443/story"), null);
assert.equal(getPublisherDomain("https://www.bbc.co.uk/news/1"), "bbc.co.uk");
assert.equal(getPublisherDomain("https://news.bbc.co.uk/news/1"), "bbc.co.uk");
assert.notEqual(getPublisherDomain("https://bbc.co.uk/a"), getPublisherDomain("https://reuters.com/a"));

const paragraph = "Türkiye ve dünyadaki gelişmeleri aktaran bu haber metni, olayın ayrıntılarını, kurumların açıklamalarını ve gelişmenin etkilerini açıklıyor. ".repeat(4);
const html = `<html><head><title>Örnek Haber</title><meta property="article:published_time" content="2027-01-01T09:00:00+03:00"></head><body><nav>menü</nav><article><p>${paragraph}</p><p>${paragraph}</p><script>window.secret = "ignore";</script></article></body></html>`;
const extracted = extractArticleText(html);
assert.equal(extracted.title, "Örnek Haber");
assert.equal(extracted.publishedDate, "2027-01-01");
const parselyHtml = `<html><head><meta name="parsely-pub-date" content="2027-01-01T10:00:00+03:00"></head><body><article><p>${paragraph}</p><p>${paragraph}</p></article></body></html>`;
assert.equal(extractArticleText(parselyHtml).publishedDate, "2027-01-01","Parsely publisher publication metadata is recognized");
const jsonLdHtml = `<html><head><script type="application/ld+json">{"@type":"NewsArticle","datePublished":"2027-01-01T10:00:00+03:00"}</script></head><body><article><p>${paragraph}</p><p>${paragraph}</p></article></body></html>`;
assert.equal(extractArticleText(jsonLdHtml).publishedDate, "2027-01-01","JSON-LD datePublished is recognized");
assert.ok(extracted.text.length > 350);
assert.ok(!extracted.text.includes("window.secret"));
assert.equal(extracted.paragraphCount, 2);

const successful = await fetchNewsArticle("https://publisher.example.org/story", async () => new Response(html, {
  status: 200, headers: { "content-type": "text/html; charset=utf-8" }
}));
assert.equal(successful.ok, true);
assert.equal(successful.publisherDomain, "example.org");

let redirectCalls = 0;
const unsafeRedirect = await fetchNewsArticle("https://publisher.example.org/story", async () => {
  redirectCalls++;
  return new Response("", { status: 302, headers: { location: "http://127.0.0.1/private" } });
});
assert.equal(unsafeRedirect.ok, false);
assert.equal(unsafeRedirect.reason, "unsafe_redirect");
const forbidden = await fetchNewsArticle("https://publisher.example.org/story", async () =>
  new Response("blocked", { status: 403, headers: { "content-type": "text/plain" } })
);
assert.equal(forbidden.ok, false);
assert.equal(forbidden.reason, "http_403","HTTP status is returned as a safe diagnostic category");
assert.equal(redirectCalls, 1);

const publishers = [
  { contentVerified: true, publisherDomain: "bbc.co.uk" },
  { contentVerified: true, publisherDomain: "reuters.com" },
  { contentVerified: true, publisherDomain: "bbc.co.uk" }
];
assert.equal(validateNewsAnswer("1. Olayın özeti [1] [2]", publishers).ok, true);
const validClaim = validateNewsAnswer("1. Olayın özeti [1] [2]", publishers);
assert.equal(validClaim.items[0].evidence.length, 2);
assert.deepEqual(validClaim.items[0].publishers, ["bbc.co.uk", "reuters.com"]);
assert.equal(validateNewsAnswer("1. Olayın özeti [1] [3]", publishers).ok, false);
assert.equal(validateNewsAnswer("1. Olayın özeti [1]", publishers).ok, false);
assert.equal(validateNewsAnswer("Desteklenmeyen düz yazı", publishers).ok, false);

console.log("News article extraction, URL safety, publisher independence, and evidence-gate tests passed.");
