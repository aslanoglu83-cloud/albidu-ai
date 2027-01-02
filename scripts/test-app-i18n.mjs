import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../assets/app-i18n.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const healthWorkflow = await readFile(new URL("../.github/workflows/production-health-check.yml", import.meta.url), "utf8");
for (const [name, pattern] of [
  ["Turkish locale", /\btr:\s*\{/],
  ["English locale", /\ben:\s*\{/],
  ["persistent language preference", /localStorage\.setItem\(KEY/],
  ["browser language suggestion", /navigator\.language/],
  ["non-Turkish browser languages fall back to English", /browserLanguage\.startsWith\("tr"\) \? "tr" : "en"/],
  ["document language metadata", /document\.documentElement\.lang\s*=\s*lang/],
  ["password recovery localization", /recoveryTitle:/],
  ["navigation localization", /newChat:/],
  ["storage reads are protected", /try\s*\{\s*return localStorage\.getItem\(KEY\)/],
  ["storage writes are protected", /try\s*\{\s*localStorage\.setItem\(KEY, language\)/],
  ["Prime upgrade star is preserved", /upgrade-star/],
  ["language selector accessibility", /setAttribute\("aria-label",d\.language\)/],
  ["login overlay has its own language selector", /authLanguageSelect/],
  ["both language selectors share the saved preference", /createLanguagePicker\(\$\("\.auth-brand"\),"authLanguageSelect"/],
  ["settings panel translations", /phoneVerification:/],
  ["Prime checkout translations", /primeDescriptionLong:/],
  ["Prime one-time payment disclosure is localized", /primeRenewalNotice:/],
  ["Prime renewal disclosure is present in checkout", /id="primeRenewalNotice"/],
  ["Prime payments remain disabled until explicitly enabled", /const PRIME_PAYMENTS_UI_ENABLED = false/],
  ["Prime personal fields stay hidden while payments are disabled", /primeFields\.classList\.toggle\("hidden",!paymentsEnabled\)/],
  ["Prime submit is blocked while payments are disabled", /window\.albiduPrimePaymentsEnabled !== true/],
  ["Prime buyer email is not populated while disabled", /if\(paymentsEnabled\) form\.elements\.email\.value/],
  ["Prime disabled checkout does not focus hidden PII fields", /else \$\("primeCancel"\)\.focus\(\)/],
  ["Prime checkout looks up availability notice by element ID", /\$\("primeAvailabilityNotice"\)/],
  ["Prime checkout looks up payment button by element ID", /\$\("primePayButton"\)/],
  ["Prime localization uses valid querySelector lookups", /const availabilityNotice=\$\("#primeAvailabilityNotice"\)/],
  ["Prime payment button label respects disabled state after all translations", /set\("#primePayButton",window\.albiduPrimePaymentsEnabled === true \? d\.securePayment : d\.paymentsUnavailableButton\);/],
  ["Prime disabled state is localized", /primePaymentsUnavailable:/],
  ["Prime privacy notice remains independently targetable", /id="primePrivacy"/],
  ["composer translations", /composerPlaceholder:/],
  ["safe text-node translation helper", /function setFirstTextWithin/],
  ["settings translation is scoped to direct settings rows", /\.settings-content > \.setting-row \.setting-copy strong/],
  ["phone verification status is translated by known state", /phoneStatusMap/],
  ["phone verification messages preserve unknown dynamic errors", /if\(phoneHelpMap\[phoneHelp\.textContent\]\)/],
  ["settings save status is preserved and translated by known state", /settingsStatusMap/],
  ["all four welcome suggestions are localized", /Research a current topic.*Edit and improve a text/s],
  ["composer attachment menu is localized", /pluginsMenu:/],
  ["auth feedback translation is exposed safely", /window\.albiduTranslateMessage = message =>/],
  ["common app status messages are translated", /uiMessageTranslations/],
  ["status bar uses the selected language", /window\.albiduTranslateMessage\(message\)/],
  ["password recovery state titles are preserved", /recoveryTitleReset:/],
  ["register password guidance is localized", /registerPasswordPlaceholder:/],
  ["dynamic recovery request state is preserved", /"İstek gönderildi":"Request sent"/],
  ["missing SMS provider explains email fallback", /Unable to get SMS provider/],
  ["workspace translations are exposed", /window\.albiduI18nText = key =>/],
  ["workspace rendering is refreshed on language switch", /window\.albiduRenderWorkspaceSection\(activeSection\)/],
  ["workspace editing form state is preserved", /snapshot\.editIndex/],
  ["workspace refresh does not overwrite admin mode", /classList\.contains\("admin-mode"\)/],
  ["workspace sections have English copy", /Create projects, edit their descriptions/ ],
  ["task workspace translations are exposed", /"New task \/ reminder"/],
  ["task workspace rerender is race guarded", /renderGeneration !== taskWorkspaceRenderGeneration/],
  ["task form state is preserved across language changes", /taskSnapshot\.recurrence/],
  ["selected language is applied before dynamic panel rendering", /document\.documentElement\.lang = lang;\s*window\.albiduAppLanguage = lang;/],
  ["admin refresh invalidates stale task render", /taskWorkspaceRenderGeneration\+\+/],
  ["workspace visibility is preserved after localization refresh", /if\(panelWasHidden\)/],
  ["admin dashboard translations are exposed", /adminTranslations/],
  ["admin dashboard can refresh on language change", /window\.albiduRenderAdminDashboard\(\)/],
  ["admin conversation selection is retained", /window\.albiduAdminSelectedConversationId/]
]) {
  const target = ["task workspace rerender is race guarded","admin refresh invalidates stale task render","admin conversation selection is retained","status bar uses the selected language","Prime renewal disclosure is present in checkout","Prime privacy notice remains independently targetable","Prime payments remain disabled until explicitly enabled","Prime personal fields stay hidden while payments are disabled","Prime submit is blocked while payments are disabled","Prime buyer email is not populated while disabled","Prime disabled checkout does not focus hidden PII fields","Prime checkout looks up availability notice by element ID","Prime checkout looks up payment button by element ID"].includes(name) ? html : source;
  assert.match(target, pattern, name + " must be present");
}
const adminStart = html.indexOf("async function renderAdminDashboard()");
const taskStart = html.indexOf("let taskWorkspaceRenderGeneration", adminStart);
assert.ok(adminStart >= 0 && taskStart > adminStart, "Admin dashboard source block must be present");
assert.match(html.slice(adminStart, taskStart), /const t = key => window\.albiduI18nText/, "Admin dashboard must define its own scoped translation helper");
assert.match(healthWorkflow, /cron:\s*"\*\/5 \* \* \* \*"/, "Production health checks must run every five minutes");
assert.doesNotMatch(healthWorkflow, /push:\s*\n\s*branches:/, "Production health checks must not race Pages deployment on push");
assert.match(healthWorkflow, /Check English public guide pages/, "Production health checks must verify English guide delivery");
assert.match(healthWorkflow, /id="forgotPasswordBtn"/, "Production health checks must verify the forgot-password entry point");
assert.match(healthWorkflow, /authLanguageSelect/, "Production health checks must verify pre-login language selection");
assert.match(healthWorkflow, /id="primeRenewalNotice"/, "Production health checks must verify the Prime one-time payment disclosure");
assert.match(healthWorkflow, /id="primeAvailabilityNotice"/, "Production health checks must verify the disabled Prime checkout notice");
assert.match(healthWorkflow, /PRIME_PAYMENTS_UI_ENABLED = false/, "Production health checks must verify Prime payments remain disabled");
assert.match(healthWorkflow, /primePaymentsUnavailable/, "Production health checks must verify the localized disabled-payment message");
assert.match(healthWorkflow, /const availabilityNotice=\$\("primeAvailabilityNotice"\)/, "Production health checks must verify checkout uses the ID helper correctly");
assert.match(healthWorkflow, /const availabilityNotice=\$\("#primeAvailabilityNotice"\)/, "Production health checks must verify localization uses querySelector correctly");
assert.match(healthWorkflow, /paymentsUnavailableButton/, "Production health checks must verify the disabled payment button label");
assert.match(healthWorkflow, /primeRenewalNotice/, "Production health checks must verify the Prime disclosure translation bundle");
assert.match(healthWorkflow, /how-to-verify-ai-sources\.html/, "Production health checks must verify the source guide");
assert.doesNotMatch(source, /https?:\/\//, "Localization must not call an external translation service");
console.log("Core Turkish/English localization contract checks passed.");
