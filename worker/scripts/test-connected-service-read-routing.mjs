import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const adapters = await readFile(new URL("../../integrations/src/provider-adapters.mjs", import.meta.url), "utf8");
const gateway = await readFile(new URL("../../integrations/src/integration-gateway.mjs", import.meta.url), "utf8");

const start = worker.indexOf("const integrationRequest");
const end = worker.indexOf("const history = normalizeHistory", start);
assert.ok(start >= 0 && end > start, "Connected-service chat router must exist before normal chat");
const route = worker.slice(start, end);

assert.match(route, /const integrationRoute/);
assert.match(route, /"drive"/);
assert.match(route, /"calendar"/);
assert.match(route, /"github"/);
assert.match(route, /isReadOnlyListIntent/);
assert.match(route, /"list_drive_files"/);
assert.match(route, /"list_calendar_events"/);
assert.match(route, /"list_public_repositories"/);
assert.match(route, /provider_id === providerId/);
assert.match(route, /item\.status === "connected"/);
assert.match(route, /action: "integrations\.invoke"/);
assert.match(route, /Güvenlik:/);
assert.doesNotMatch(route, /create_file|delete_file|send_email|calendar\.events\.write|workers\.deploy|run_workflow/);

assert.match(adapters, /list_drive_files/);
assert.match(adapters, /list_calendar_events/);
assert.match(adapters, /timeMin=/);
assert.match(adapters, /list_public_repositories/);
assert.match(gateway, /"list_drive_files":"drive\.files\.read"/);
assert.match(gateway, /"list_calendar_events":"calendar\.read"/);
assert.match(gateway, /list_public_repositories:"repo\.read\.public"/);

const writeIntentMatch = route.match(/const hasPositiveWriteIntent\s*=\s*(\/.*?\/i)\.test\(integrationRequest\)/s);
assert.ok(writeIntentMatch, "Positive write-intent detector must be present");
const regexLiteral = writeIntentMatch[1];
const regexEnd = regexLiteral.lastIndexOf("/");
const writeIntent = new RegExp(regexLiteral.slice(1, regexEnd), regexLiteral.slice(regexEnd + 1));
const listIntent = /(listele|göster|getir|görüntüle|goster|bul)/i;
const negatedReadOnlyRequest = "Google Drive hesabımdaki son 5 dosyayı listele. Dosyaları açma veya indirme. Hiçbir dosya oluşturma, silme, taşıma, paylaşma ya da değiştirme.";
const positiveWriteRequest = "Google Drive dosyalarını listele ve bir dosyayı sil.";
const modifiedDateReadRequest = "Google Drive hesabımdaki son 5 dosyayı listele. Her dosya için adını, türünü, son değiştirilme tarihini ve dosya kimliğini göster.";
assert.equal(listIntent.test(negatedReadOnlyRequest) && !writeIntent.test(negatedReadOnlyRequest), true,
  "Negated safety prohibitions must not block read-only listing");
assert.equal(listIntent.test(modifiedDateReadRequest) && !writeIntent.test(modifiedDateReadRequest), true,
  "The noun phrase \"son değiştirilme tarihi\" must not be classified as a positive write request");
assert.equal(listIntent.test(positiveWriteRequest) && !writeIntent.test(positiveWriteRequest), false,
  "A positive write request must not enter the read-only listing route");
assert.ok(route.includes('const input = { limit: integrationRoute === "drive" ? 5 : 10 }'));
assert.match(route, /Dosya kimliği:/);

console.log("Drive, Calendar and GitHub read-only chat routing: 22 contract checks passed.");
