import assert from "node:assert/strict";
import { parseCsv, parseDataset, buildSvgChart } from "../assets/data-studio.mjs";

const csv=parseCsv('Name,Value\n"Acme, Inc",10\nBeta,20');
assert.equal(csv.rows.length,2);
assert.equal(csv.rows[0].Name,"Acme, Inc");
assert.equal(csv.rows[1].Value,"20");

const fs = await import("node:fs/promises");
const html = await fs.readFile(new URL("../index.html", import.meta.url), "utf8");
const i18n = await fs.readFile(new URL("../assets/app-i18n.js", import.meta.url), "utf8");
assert.match(html, /data-section="Data Studio"/);
assert.match(i18n, /set\(\x27\[data-section="Data Studio"\] \.nav-label\x27,d\.dataStudio\)/);
assert.match(i18n, /"Data Studio":"Data Studio"/);
assert.match(html, /dataStudioFile/);
assert.match(html, /dataStudioPreview/);
assert.match(html, /dataStudioItemId/);
assert.match(html, /albiduDataStudioLoad/);
assert.match(html, /visualizations:Array\.isArray\(value\.visualizations\)/);
assert.match(html, /workspace\.save/);
assert.match(html, /window\.albiduDataStudioLoad/);
assert.match(html, /format:"albidu-chart-v1"/);
assert.match(html, /kind:"visualizations"/);

const json=parseDataset(JSON.stringify([{month:"Jan",sales:12},{month:"Feb",sales:18}]));
assert.deepEqual(json.columns,["month","sales"]);
assert.equal(json.rows[1].sales,18);

for(const type of ["bar","line","pie"]){
  const svg=buildSvgChart(json.rows,{type,labelKey:"month",valueKey:"sales",title:"Sales"});
  assert.match(svg,/^<svg /);
  assert.match(svg,/Sales/);
}
const escaped=buildSvgChart([{label:"<script>alert(1)</script>",value:2}],{type:"bar",labelKey:"label",valueKey:"value",title:"<img src=x>"});
assert.doesNotMatch(escaped,/<script>/);
assert.doesNotMatch(escaped,/<img/);
assert.match(escaped,/&lt;script&gt;/);

assert.throws(()=>parseCsv('a,b\n"broken,1'),/kapatılmamış/);
assert.throws(()=>parseDataset("{invalid"),/JSON verisi geçerli değil/);
assert.throws(()=>buildSvgChart([{x:"A",y:-1}],{type:"pie",labelKey:"x",valueKey:"y"}),/pozitif/);
assert.throws(()=>buildSvgChart([{x:"A",y:"n/a"}],{type:"bar",labelKey:"x",valueKey:"y"}),/sayısal/);
assert.throws(()=>buildSvgChart([{x:"A",y:1}],{type:"scatter",labelKey:"x",valueKey:"y"}),/desteklenmiyor/);
assert.throws(()=>parseCsv("x".repeat(90001)),/90 KB/);

// CI regression coverage for Data Studio chart parsing and persistence.
console.log("DATA_STUDIO_PASSED: CSV/JSON parsing, bar/line/pie SVG charts, XSS escaping and input validation.");
