import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync("index.html", "utf8");

const stagingConfigTag = '<script src="integrations/staging-config.js"></script>';
const stagingConfigPosition = html.indexOf(stagingConfigTag);
const appConfigPosition = html.indexOf("const ALBIDU_CONFIG = window.ALBIDU_CONFIG || {};");
if (stagingConfigPosition < 0 || appConfigPosition < 0 || stagingConfigPosition > appConfigPosition) {
  throw new Error("index.html: isteğe bağlı staging-config.js, uygulama yapılandırmasından önce yüklenmelidir.");
}

if (!/^\s*<!doctype html>/i.test(html)) {
  throw new Error("index.html: HTML5 doctype bulunamadı.");
}

const conversationDeleteContract = [
  ["delete action", /async function deleteConversation\\(conversationId\\)/],
  ["explicit confirmation", /window\\.confirm\\(["'][^"']*kalıcı olarak silinsin mi/],
  ["owner-scoped deletion", /\\.from\\(["']conversations["']\\)[\\s\\S]{0,180}\\.delete\\(\\)[\\s\\S]{0,180}\\.eq\\(["']user_id["'], ownerId\\)/],
  ["deleted row verification", /data\\.some\\(item => item\\.id === conversationId\\)/],
  ["pinned item cleanup", /pinned\\.filter\\(id => id !== conversationId\\)/],
  ["active conversation reset", /activeConversationId === conversationId[\\s\\S]{0,260}rememberActiveConversation\\(["']__new__["']\\)/]
];
for (const [label, pattern] of conversationDeleteContract) {
  if (!pattern.test(html)) throw new Error("Sohbet silme güvenlik sözleşmesi başarısız: " + label);
}

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m => m[1]);
const seen = new Set();
const duplicates = new Set();

for (const id of ids) {
  if (seen.has(id)) duplicates.add(id);
  seen.add(id);
}

if (duplicates.size) {
  throw new Error("Tekrarlanan HTML id değerleri: " + [...duplicates].join(", "));
}

const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const inlineScripts = scriptTags.filter(([, attrs, code]) =>
  !/\bsrc\s*=/i.test(attrs) && code.trim()
);

if (!inlineScripts.length) {
  throw new Error("index.html içinde kontrol edilecek satır içi JavaScript bulunamadı.");
}

inlineScripts.forEach(([, , code], index) => {
  new vm.Script(code, { filename: "index.html:inline-script-" + (index + 1) + ".js" });
});

console.log("AlBiDu AI kalite kontrolü başarılı.");
console.log("HTML id kontrolü: " + ids.length + " benzersiz id.");
console.log("JavaScript sözdizimi: " + inlineScripts.length + " satır içi script başarılı.");
