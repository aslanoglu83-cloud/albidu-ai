import { readFileSync } from "node:fs";

const pages = [
  ["kvkk-aydinlatma.html", ["KVKK", "11'inci maddesi", "aslanoglu83@gmail.com"]],
  ["gizlilik.html", ["Gizlilik", "Supabase", "Cloudflare", "aslanoglu83@gmail.com"]],
  ["kullanim-kosullari.html", ["Kullanım Koşulları", "yapay zekâ", "aslanoglu83@gmail.com"]],
  ["cerezler.html", ["Çerez", "localStorage", "aslanoglu83@gmail.com"]]
];

for (const [path, required] of pages) {
  const html = readFileSync(path, "utf8");
  if (!/^\s*<!doctype html>/i.test(html)) {
    throw new Error(path + ": HTML5 doctype missing.");
  }
  if (!/<html\b[^>]*lang=["']tr["']/i.test(html)) {
    throw new Error(path + ": Turkish document language missing.");
  }
  if (!/TASLAK[\s\S]*?YAYIN VE HUKUKİ İNCELEME BEKLİYOR/i.test(html)) {
    throw new Error(path + ": draft/publication warning missing.");
  }
  if (!/name=["']robots["'][^>]*content=["']noindex,\s*nofollow["']/i.test(html)) {
    throw new Error(path + ": draft must remain noindex,nofollow until approved.");
  }
  for (const phrase of required) {
    if (!html.toLocaleLowerCase("tr-TR").includes(phrase.toLocaleLowerCase("tr-TR"))) {
      throw new Error(path + ": required content missing: " + phrase);
    }
  }
  if (!/Ali İhsan Aslanoğlu/.test(html) || !/0554 201 17 73/.test(html)) {
    throw new Error(path + ": data-controller contact details incomplete.");
  }
}

const index = readFileSync("index.html", "utf8");
for (const [path] of pages) {
  if (!index.includes('href="' + path + '"')) {
    throw new Error("index.html: legal link missing for " + path);
  }
}

const readme = readFileSync("legal/README.md", "utf8");
for (const [path] of pages) {
  if (!readme.includes("/" + path)) {
    throw new Error("legal/README.md: publication checklist missing " + path);
  }
}

console.log("Legal draft validation passed: 4 pages, draft warnings, noindex protection, contact details and application links.");
