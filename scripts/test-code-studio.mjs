import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = (await readFile(new URL("../index.html", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

for (const id of [
  "codeStudioHtml", "codeStudioCss", "codeStudioJs",
  "codeStudioPreview", "codeStudioPreviewFrame", "codeStudioPublish", "codeStudioVersions", "codeStudioUnpublish", "codeStudioPublicLink",
  "codeStudioSave", "codeStudioDownload", "codeStudioAI", "codeStudioTemplate", "codeStudioLoadTemplate"
]) assert.match(html, new RegExp('id="' + id + '"'));

assert.match(html, /sandbox="allow-scripts"/);
assert.match(html, /connect-src 'none'/);
assert.match(html, /form-action 'none'/);
assert.match(html, /frame-src 'none'/);
assert.match(html, /escapeClosingTag/);
assert.match(html, /String\.fromCharCode\(92\)/);
assert.match(html, /srcdoc = documentText/);
assert.match(html, /format: "albidu-web-project-v1"/);
assert.match(html, /window\.albiduPendingCodeTask = true/);
assert.match(html, /String\.fromCharCode\(10\)/);
assert.match(html, /HTML dosyasını indir/);
assert.match(html, /const codeStudioTemplates/);
const templateMatch=html.match(/const codeStudioTemplates = (\{[\s\S]*?\});\n    const htmlEditor/);
assert.ok(templateMatch,"starter template registry must be parseable JSON");
const templates=JSON.parse(templateMatch[1]);
for (const name of ["landing","todo","calculator","dashboard"]) {
  assert.ok(templates[name]?.html && templates[name]?.css && templates[name]?.js,name+" template must include HTML, CSS and JavaScript");
  assert.doesNotThrow(()=>new Function(templates[name].js),name+" template JavaScript must parse");
  assert.ok(!templates[name].js.includes("http://") && !templates[name].js.includes("https://"),name+" template must not require external network resources");
}
for (const template of ["landing","todo","calculator","dashboard"]) assert.ok(html.includes('"'+template+'":{'),template+" template must be present");
assert.match(html, /code\.publish\.create/);
assert.match(html, /code\.publish\.versions/);
assert.match(html, /code\.publish\.restore/);
assert.match(html, /code\.publish\.remove/);
assert.match(html, /CSP sandbox/);

assert.match(worker, /const isCodeTask = requestedTaskType === "code"/);
assert.doesNotMatch(worker, /if \(isCodeTask && !hasPrime\)/);
assert.match(worker, /if \(isAdmin\) return null/);
assert.match(worker, /limit: 10/);

console.log("ALBIDU_CODE_STUDIO_PASSED: isolated preview, cloud project save, HTML export, AI code routing and Free quota contract.");
