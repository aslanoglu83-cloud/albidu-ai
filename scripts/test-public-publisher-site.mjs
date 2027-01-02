import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const pages=[read("../rehber/index.html"),read("../rehber/dogru-prompt-yazma.html"),read("../rehber/kaynak-dogrulama.html")];
for(const [i,p] of pages.entries()){assert.match(p,/<html lang="tr">/);assert.match(p,/<meta name="description"/);assert.match(p,/<link rel="canonical"/);assert.match(p,/<meta name="robots" content="index,follow"/);assert.match(p,/AlBiDu AI/);}
assert.match(pages[0],/dogru-prompt-yazma\.html/);assert.match(pages[0],/kaynak-dogrulama\.html/);assert.match(pages[1],/Kaynak ve belirsizlik/);assert.match(pages[2],/Crossref/);assert.match(pages[2],/bağımsızlığını/);
const englishPages=[
  read("../en/guide/index.html"),
  read("../en/guide/how-to-write-effective-ai-prompts.html"),
  read("../en/guide/how-to-verify-ai-sources.html")
];
for(const [i,p] of englishPages.entries()){
  assert.match(p,/<html lang="en">/);
  assert.match(p,/<meta name="description"/);
  assert.match(p,/<link rel="canonical"/);
  assert.match(p,/<link rel="alternate" hreflang="tr"/);
  assert.match(p,/<link rel="alternate" hreflang="en"/);
  assert.match(p,/<meta name="robots" content="index,follow"/);
  assert.match(p,/AlBiDu AI/);
}
assert.match(englishPages[0],/how-to-write-effective-ai-prompts\.html/);
assert.match(englishPages[0],/how-to-verify-ai-sources\.html/);
assert.match(englishPages[1],/Source and uncertainty rules/);
assert.match(englishPages[2],/Assess source independence/);
const sitemap=read("../sitemap.xml"),robots=read("../robots.txt"),app=read("../index.html");
for(const path of ["/rehber/","/rehber/dogru-prompt-yazma.html","/rehber/kaynak-dogrulama.html","/en/guide/","/en/guide/how-to-write-effective-ai-prompts.html","/en/guide/how-to-verify-ai-sources.html"])assert.ok(sitemap.includes("https://aslanoglu83-cloud.github.io/albidu-ai"+path));
assert.match(robots,/Sitemap: .*sitemap\.xml/);
assert.doesNotMatch(app,/pagead2\.googlesyndication\.com|adsbygoogle|google_ad_client/,"Never place display ads in private chat UI");
console.log("Public publisher site tests passed.");
