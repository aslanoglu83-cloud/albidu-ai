import fs from "node:fs";
import assert from "node:assert/strict";

const worker = fs.readFileSync("worker/src/index.js", "utf8");
const semanticEvidence = fs.readFileSync("worker/src/semantic-evidence.mjs", "utf8");
const researchConfidence = fs.readFileSync("worker/src/research-confidence.mjs", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261227_active_task_limit.sql", "utf8");
const remindersMigration = fs.readFileSync("supabase/migrations/20261227_reminders_tasks.sql", "utf8");
const integrationTest = fs.readFileSync("supabase/tests/verify_task_limits.sql", "utf8");

const checks = [
  ["Worker doğal dil görev uç noktası", worker.includes('task.create_from_text')],
  ["Worker yönetici kotası istisnası", worker.includes("if (!isAdmin)")],
  ["Worker üç aktif görev kontrolü", worker.includes("activeTasks.length >= 3")],
  ["Worker limit hata kodu", worker.includes("TASK_LIMIT_REACHED")],
  ["Tarihsiz görevlerde null tarih desteği", worker.includes('parsed.due_at.trim() ? parsed.due_at : null')],
  ["Hatırlatmalarda tarih zorunluluğu", worker.includes('if (kind === "reminder")') && worker.includes("!dueAt || !remindAt")],
  ["Geçersiz görev türünü reddetme", worker.includes('parsed.kind !== "task" && parsed.kind !== "reminder"')],
  ["Tekrarlama yalnızca hatırlatmalarda", worker.includes('kind === "reminder" && ["none","yearly","monthly","weekly","daily"]')],
  ["Cron zamanlayıcısı", worker.includes("async scheduled")],
  ["Cron service-role anahtarı", worker.includes("SUPABASE_SERVICE_ROLE_KEY")],
  ["Cloudflare arka plan hafıza yürütmesi", worker.includes("async fetch(request, env, ctx)") && worker.includes("ctx.waitUntil(memoryExtractionTask)")],
  ["SQL yönetici e-posta istisnası", migration.includes("aslanoglu83@gmail.com")],
  ["SQL kullanıcı bazlı advisory lock", migration.includes("pg_advisory_xact_lock")],
  ["SQL üç aktif görev kuralı", migration.includes("active_count >= 3")],
  ["SQL doğrulanmış trigger", migration.includes("user_tasks_active_limit_guard")],
  ["Arayüz görev kotası göstergesi", html.includes('id="taskQuota"')],
  ["Arayüz tamamlandı/iptal işlemleri", html.includes('status:"completed"') && html.includes('status:"cancelled"')],
  ["Arayüz bildirim kutusu", html.includes('id="taskNotifications"')],
  ["Yapılacaklar listesi doğal dil algılama", html.includes("yapılacaklar(?:\\s+listem(?:e)?)?")],
  ["Görev türünde hatırlatma tekrarı kapalı", html.includes('kind === "reminder" ? $("taskRecurrence").value : "none"')],
  ["Arayüz bildirim zamanı olay tarihini aşamaz", html.includes("Date.parse(remindAt) > Date.parse(dueAt)")],
  ["Görev kaydı bildirim vaadi vermiyor", html.includes('savedTask.kind === "reminder"')],
  ["SQL entegrasyon testi: dördüncü görev reddi", integrationTest.includes("TASK_LIMIT_REACHED")],
  ["SQL entegrasyon testi: tamamlanınca hak açılması", integrationTest.includes("status = 'completed'")],
  ["SQL entegrasyon testi: iptal edilince hak açılması", integrationTest.includes("status = 'cancelled'")],
  ["Doğrudan/dolaylı ilgililik için kanıt zorunlu", semanticEvidence.includes("const evidenceMissing =") && semanticEvidence.includes('category === "direct" || category === "indirect"')],
  ["Kanıtsız olumlu sınıflandırma belirsize düşürülür", semanticEvidence.includes('category: "uncertain"') && semanticEvidence.includes("Doğrudan veya dolaylı ilgililik için kaynakta doğrulanabilir kanıt sunulmadı.")],
  ["Eşleşmeyen kaynak kanıtı kabul edilmez", semanticEvidence.includes("!normalizedSource.includes(normalizedEvidence)")],
  ["Semantik istem olumlu sınıflandırmada kanıt ister", worker.includes("direct veya indirect sınıflandırmasında evidence boş bırakılamaz")],
  ["Araştırma kaynak desteği modülü Worker'a bağlı", worker.includes('import { buildEvidenceAssessment } from "./research-confidence.mjs"')],
  ["Araştırma raporu kaynak desteği seviyesini gösterir", worker.includes("Kanıt desteği değerlendirmesi:") && worker.includes("evidenceAssessment.level")],
  ["Alan adı çeşitliliği yalnızca doğrudan kaynaklardan hesaplanır", researchConfidence.includes("directSources.map(source => getHost(source.url))")],
  ["Kaynak desteği doğruluk olasılığı olarak sunulmaz", researchConfidence.includes("iddianın doğruluk olasılığı değildir")],
  ["DOI sayımı yalnızca kaynakçadaki DOI ile eşleştirilir", researchConfidence.includes("doi && sourceDois.has(doi)")],
  ["Haftalık tekrar yerel saat dilimini korur", remindersMigration.includes("at time zone task_record.timezone) + interval '7 days'")],
  ["Günlük tekrar yerel saat dilimini korur", remindersMigration.includes("at time zone task_record.timezone) + interval '1 day'")]
];

for (const [name, passed] of checks) {
  console.log((passed ? "PASS " : "FAIL ") + name);
  assert.ok(passed, "Kontrol başarısız: " + name);
}

console.log("AlBiDu reminder static contract checks: " + checks.length + " passed.");
