import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const fileInput = html.match(/<input type="file" id="fileInput"[^>]+>/)?.[0] || "";

assert.ok(fileInput.includes(".xlsx") && fileInput.includes(".xls"), "Excel extensions must be selectable");
assert.match(html, /async function loadXlsxLibrary\(\)/, "SheetJS loader must exist");
assert.ok(html.includes("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"), "Use the official pinned SheetJS browser build");
assert.match(html, /async function extractSpreadsheetText\(file\)/, "Spreadsheet extraction must exist");
assert.match(html, /sheetRows:201/, "Workbook parsing must cap parsed rows");
assert.match(html, /Math\.min\(sheetNames\.length, 8\)/, "Workbook parsing must cap sheet count");
assert.match(html, /slice\(0, 200\)/, "Workbook parsing must cap rows per sheet");
assert.match(html, /row\.slice\(0, 40\)/, "Workbook parsing must cap columns per row");
assert.match(html, /slice\(0, 300\)/, "Cell text must be bounded");
assert.match(html, /isSpreadsheet \? 2 \* 1024 \* 1024 : maxFileBytes/, "Excel files must have a stricter compressed-size cap");
assert.match(html, /xlsx\|xls/, "Excel extensions must be allowed by the file reader");
assert.match(html, /isSpreadsheet\s*\?\s*await extractSpreadsheetText\(file\)/, "Excel files must use the spreadsheet parser");

console.log("Spreadsheet import safety contract: 12 assertions passed.");
