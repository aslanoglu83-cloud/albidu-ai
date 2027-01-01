import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");

assert.match(html, /answer-excel-export-btn/, "Assistant responses must expose an Excel export action");
assert.match(html, /excelButton\.textContent = "↓ Excel olarak indir"/, "Excel export action must be clearly labeled");
assert.match(html, /function splitMarkdownTableRow\(line\)/, "Markdown table rows must be parsed");
assert.match(html, /function exportTextXlsx\(content\)/, "Excel export function must exist");
assert.match(html, /XLSX\.utils\.aoa_to_sheet\(rows\)/, "Export must create a worksheet from bounded rows");
assert.match(html, /XLSX\.writeFile\(workbook, "AlBiDu-AI-cikti\.xlsx"/, "Export must create an XLSX workbook");
assert.match(html, /row\.slice\(0, 40\)/, "Export must cap table columns");
assert.match(html, /lines\.slice\(0, 5000\)/, "Export must cap plain-text rows");
assert.match(html, /String\(cell\)\.slice\(0, 300\)/, "Export must cap cell length");
assert.match(html, /await exportTextXlsx\(content\)/, "The assistant export button must invoke the export function");

console.log("Excel export safety contract: 10 assertions passed.");
