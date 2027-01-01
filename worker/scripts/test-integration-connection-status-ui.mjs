import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync("integrations/ui.js", "utf8");
assert.match(ui, /api\("integrations\.connections\.list"\)/);
assert.match(ui, /api\("integrations\.catalog"\)/);
assert.match(ui, /connected \? "Bağlı"/);
assert.match(ui, /pending \? "Yetkilendirme bekleniyor"/);
assert.match(ui, /serverStatus === "connectable"/);
assert.match(ui, /tokenAuth: true/);
assert.match(ui, /type = "password"/);
assert.match(ui, /api\("integrations\.token\.connect"/);
assert.match(ui, /field\.value = ""/);
assert.match(ui, /provider\.oauth && !connected && !pending/);
assert.match(ui, /"Durum alınamadı"/);
assert.match(ui, /integration-search/);
assert.match(ui, /integration-category/);
assert.match(ui, /applyCatalogFilters/);
assert.match(ui, /Aramana uygun servis bulunamadı/);
assert.match(ui, /Servisler gösteriliyor/);

console.log("Integration connection status and token UI: 12 assertions passed.");
