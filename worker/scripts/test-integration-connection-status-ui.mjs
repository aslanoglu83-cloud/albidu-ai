import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync("integrations/ui.js", "utf8");
assert.match(ui, /Bağlantı durumları sunucudan doğrulanıyor/);
assert.match(ui, /Henüz bağlı hesap yok/);
assert.match(ui, /connected \? "Bağlı"/);
assert.match(ui, /pending \? "Yetkilendirme bekleniyor"/);
assert.match(ui, /provider\.oauth \? "Bağlı değil"/);
assert.match(ui, /"Durum alınamadı"/);
assert.match(ui, /provider\.oauth && !connected && !pending/);
assert.doesNotMatch(ui, /Sunucu doğrulaması gerekli/);

console.log("Integration connection status UI: 8 assertions passed.");
