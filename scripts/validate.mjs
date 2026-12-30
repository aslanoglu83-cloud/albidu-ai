import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync("index.html", "utf8");
const workerSource = readFileSync("worker/src/index.js", "utf8");
const memoryMigration = readFileSync("supabase/migrations/20261229170000_user_memories.sql", "utf8");
const memorySecurityTest = readFileSync("supabase/tests/verify_user_memories_security.sql", "utf8");

const stagingConfigTag = '<script src="integrations/staging-config.js"></script>';
const stagingConfigPosition = html.indexOf(stagingConfigTag);
const appConfigPosition = html.indexOf("const ALBIDU_CONFIG = window.ALBIDU_CONFIG || {};");
if (stagingConfigPosition < 0 || appConfigPosition < 0 || stagingConfigPosition > appConfigPosition) {
  throw new Error("index.html: isteğe bağlı staging-config.js, uygulama yapılandırmasından önce yüklenmelidir.");
}

if (!/^\s*<!doctype html>/i.test(html)) {
  throw new Error("index.html: HTML5 doctype bulunamadı.");
}

const healthEndpointContract = [
  ["health endpoint is GET/HEAD only", /requestUrl\.pathname === ["']\/health["'][\s\S]{0,240}request\.method !== ["']GET["'][\s\S]{0,120}request\.method !== ["']HEAD["']/],
  ["health endpoint returns HTTP 200", /requestUrl\.pathname === ["']\/health["'][\s\S]{0,900}status: 200/],
  ["CORS advertises health methods", /Access-Control-Allow-Methods["']:\s*["']GET, HEAD, POST, OPTIONS/],
  ["health response does not expose secrets", /service: ["']albidu-ai-api["'][\s\S]{0,220}environment: env\.INTEGRATION_ENV/]
];
for (const [label, pattern] of healthEndpointContract) {
  if (!pattern.test(workerSource)) throw new Error("Worker sağlık kontrolü sözleşmesi başarısız: " + label);
}

const conversationDeleteContract = [
  ["delete action", /async function deleteConversation\(conversationId\)/],
  ["explicit confirmation", /kalıcı olarak silinsin mi/],
  ["owner-scoped deletion", /\.from\(["']conversations["']\)[\s\S]{0,180}\.delete\(\)[\s\S]{0,180}\.eq\(["']user_id["'], ownerId\)/],
  ["deleted row verification", /data\.some\(item => item\.id === conversationId\)/],
  ["pinned item cleanup", /pinned\.filter\(id => id !== conversationId\)/],
  ["active conversation reset", /activeConversationId === conversationId[\s\S]{0,260}rememberActiveConversation\(["']__new__["']\)/]
];
for (const [label, pattern] of conversationDeleteContract) {
  if (!pattern.test(html)) throw new Error("Sohbet silme güvenlik sözleşmesi başarısız: " + label);
}

const memoryManagementContract = [
  ["memory API uses current Supabase access token", /["']Authorization["']\s*:\s*["']Bearer ["']\s*\+\s*token/],
  ["memory list action", /callMemoryApi\(["']memory\.list["']\)/],
  ["memory update action", /callMemoryApi\(["']memory\.update["']/],
  ["memory delete action", /callMemoryApi\(["']memory\.delete["']/],
  ["explicit confirmation before clearing memories", /Tüm kayıtlı hafızalar kalıcı olarak silinsin mi[\s\S]{0,300}confirm:true/]
];
for (const [label, pattern] of memoryManagementContract) {
  if (!pattern.test(html)) throw new Error("Hafıza yönetimi sözleşmesi başarısız: " + label);
}

const notificationDeleteContract = [
  ["Worker notification deletion actions", /notifications\.delete[\s\S]{0,1800}notifications\.clear/],
  ["notification delete is scoped to authenticated owner", /user_id:\s*\`eq\.\$\{authenticatedUser\.id\}\`/],
  ["bulk notification deletion requires explicit confirmation", /body\.confirm !== true/],
  ["single notification deletion verifies deleted row", /deletedRows\.length !== 1/],
  ["frontend exposes per-notification delete", /notifications\.delete/],
  ["frontend exposes confirmed bulk delete", /notifications\.clear[\s\S]{0,100}confirm:true/]
];
for (const [label, pattern] of notificationDeleteContract) {
  if (!pattern.test(workerSource + "\n" + html)) throw new Error("Bildirim silme sözleşmesi başarısız: " + label);
}

const persistentMemorySchemaContract = [
  ["user memories table", /create table if not exists public\.user_memories/i],
  ["auth user cascade", /user_id uuid not null references auth\.users\(id\) on delete cascade/i],
  ["stable unique memory key", /unique \(user_id, memory_key\)/i],
  ["bounded memory value", /memory_value varchar\(500\)/i],
  ["RLS enabled", /enable row level security/i],
  ["explicit deny policy", /using \(false\)[\s\S]{0,80}with check \(false\)/i],
  ["service role only grant", /grant all on public\.user_memories to service_role/i],
  ["verification SQL checks cascade", /user_memories user_id FK cascade is missing/i],
  ["verification SQL checks client privileges", /anon\/authenticated unexpectedly have direct SELECT privilege/i]
];
for (const [label, pattern] of persistentMemorySchemaContract) {
  if (!pattern.test(memoryMigration + "\n" + memorySecurityTest)) {
    throw new Error("Kalıcı hafıza şema sözleşmesi başarısız: " + label);
  }
}

const explicitMemorySaveContract = [
  ["explicit save intent is detected without relying on the extraction model", workerSource.includes("const explicitSaveRequested =")],
  ["verification token is persisted with a deterministic key", workerSource.includes('const key = "explicit_"') && workerSource.includes('return [{ key, value: token, category: "project" }]')],
  ["explicit memory writes still pass through the service-role persistence path", workerSource.includes("savePersistentMemories(extracted)")]
];
for (const [label, passed] of explicitMemorySaveContract) {
  if (!passed) throw new Error("Açık hafıza kaydetme sözleşmesi başarısız: " + label);
}

const memoryServiceAccessContract = [
  ["service role key is required for memory access", /const memoryServiceKey = env\.SUPABASE_SERVICE_ROLE_KEY/],
  ["memory management rejects missing service role configuration", /if \(!memoryServiceHeaders\)[\s\S]{0,160}Sunucu hafıza erişimi yapılandırılmamış/],
  ["memory list uses service role headers", /const loadPersistentMemories[\s\S]{0,1100}headers: memoryServiceHeaders/],
  ["memory writes use service role headers", /headers: \{[\s\S]{0,160}\s\.\.\.memoryServiceHeaders/],
  ["memory API retains authenticated owner filters", /user_id: `eq\.\$\{authenticatedUser\.id\}`/]
];
for (const [label, pattern] of memoryServiceAccessContract) {
  if (!pattern.test(workerSource)) {
    throw new Error("Hafıza servis erişimi güvenlik sözleşmesi başarısız: " + label);
  }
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
