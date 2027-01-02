import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildAdminReadiness } from "../src/admin-readiness.mjs";

const request = new Request("https://api.example.com/");
const statusMap = checks => new Map(checks.map(check => [check.id,check]));
const missing = buildAdminReadiness({},request,"tr");
const missingChecks=statusMap(missing.checks);
assert.equal(missingChecks.get("admin_rights").status,"ready");
assert.equal(missingChecks.get("web_publishing").status,"ready");
assert.equal(missingChecks.get("custom_domain").status,"needs_configuration");
assert.equal(missingChecks.get("image_analysis").status,"needs_configuration");
assert.equal(missingChecks.get("image_analysis_model_license").status,"ready");
assert.equal(missingChecks.get("image_analysis_cost").status,"manual_check");
assert.equal(missingChecks.get("pwa").status,"ready");
assert.equal(missingChecks.get("ai_agents").status,"manual_check");
assert.equal(missingChecks.get("custom_model_training").status,"not_implemented");
assert.equal(missingChecks.get("native_app_build").status,"not_implemented");
assert.match(missingChecks.get("admin_rights").detail,/ham fotoğraf dosya boyutu sınırı uygulanmaz/);
assert.equal(missingChecks.get("ai").status,"needs_configuration");
assert.equal(missingChecks.get("rag").status,"needs_configuration");
assert.equal(missingChecks.get("payments").status,"needs_configuration");
assert.equal(missingChecks.get("google").status,"needs_configuration");
assert.match(missingChecks.get("google").detail,/GOOGLE_CLIENT_ID/);
assert.match(missingChecks.get("google").detail,/GOOGLE_CLIENT_SECRET/);
assert.match(missingChecks.get("google").detail,/https:\/\/api\.example\.com\/integrations\/oauth\/callback/);
assert.match(missingChecks.get("slack").detail,/SLACK_CLIENT_ID/);
assert.match(missingChecks.get("slack").detail,/SLACK_CLIENT_SECRET/);

assert.equal(missingChecks.get("dropbox").status,"needs_configuration");
assert.equal(missingChecks.get("sms_recovery").status,"needs_configuration");
assert.equal(missingChecks.get("turnstile").status,"manual_check");
assert.equal(missingChecks.get("firecrawl").status,"security_disabled");
assert.equal(missingChecks.get("mcp").status,"security_disabled");
assert.equal(missingChecks.get("pubmed").status,"ready");

const secretKey=btoa("0123456789abcdef0123456789abcdef");
const configuredEnv={
  AI:{run(){}}, DB:{},
  SUPABASE_URL:"https://project.supabase.co",
  SUPABASE_PUBLISHABLE_KEY:"publishable-placeholder",
  SUPABASE_SERVICE_ROLE_KEY:"service-role-placeholder",
  IYZICO_ENABLED:"true",IYZICO_API_KEY:"iyzico-key",IYZICO_SECRET_KEY:"iyzico-secret",
  IYZICO_BASE_URL:"https://sandbox-api.iyzipay.com",
  INTEGRATION_ENCRYPTION_KEY:secretKey,
  INTEGRATION_ACTIVE_KEY_VERSION:"v1",
  INTEGRATION_OAUTH_REDIRECT_URI:"https://api.example.com/integrations/oauth/callback",
  INTEGRATION_RATE_LIMITER:{limit(){}},
  GOOGLE_CLIENT_ID:"google-id",GOOGLE_CLIENT_SECRET:"google-secret",
  GITHUB_CLIENT_ID:"github-id",GITHUB_CLIENT_SECRET:"github-secret",
  SLACK_CLIENT_ID:"slack-id",SLACK_CLIENT_SECRET:"slack-secret",
  DROPBOX_CLIENT_ID:"dropbox-id",DROPBOX_CLIENT_SECRET:"dropbox-secret"
};
const urlSafeKey=btoa(String.fromCharCode(251,255).repeat(16)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const urlSafe=buildAdminReadiness({...configuredEnv,INTEGRATION_ENCRYPTION_KEY:urlSafeKey},request,"en");
assert.equal(statusMap(urlSafe.checks).get("integration_crypto").status,"ready","base64url encryption keys must be recognized like the credential keyring resolver");

const ready=buildAdminReadiness(configuredEnv,request,"en");
const checks=statusMap(ready.checks);
const productionConfigured=buildAdminReadiness({...configuredEnv,IYZICO_BASE_URL:"https://api.iyzipay.com"},request,"en");
assert.equal(statusMap(productionConfigured.checks).get("payments").status,"manual_check","production credentials still require a live payment and webhook test");
const authWithoutServiceRole=buildAdminReadiness({...configuredEnv,SUPABASE_SERVICE_ROLE_KEY:""},request,"en");
assert.equal(statusMap(authWithoutServiceRole.checks).get("auth").status,"ready","Supabase Auth must not require the service-role key");

for(const id of ["admin_rights","code_studio","ai_studio","data_studio","web_publishing","pwa","ai","auth","workspace","integration_crypto","google","github","slack","dropbox","supabase_plugin","cloudflare_plugin","pubmed"]) {
  assert.equal(checks.get(id).status,"ready",id+" should be ready when its dependencies are configured");
}
assert.equal(checks.get("rag").status,"needs_configuration");
assert.equal(statusMap(buildAdminReadiness({...configuredEnv,RAG_ENABLED:"true",RAG_VECTORIZE:{}},request,"en").checks).get("rag").status,"manual_check");
assert.equal(checks.get("images").status,"external_limit_unknown");
assert.equal(checks.get("web_publishing").status,"ready");
assert.match(checks.get("web_publishing").detail,/public Worker URLs/);
assert.equal(checks.get("custom_domain").status,"needs_configuration");
assert.equal(checks.get("pwa").status,"ready");
assert.equal(checks.get("native_app_build").status,"not_implemented");
assert.equal(checks.get("image_analysis").status,"needs_configuration");
const imageFlags=buildAdminReadiness({...configuredEnv,IMAGE_ANALYSIS_ENABLED:"true",IMAGE_ANALYSIS_META_LICENSE_ACCEPTED:"true"},request,"en");
assert.equal(statusMap(imageFlags.checks).get("image_analysis").status,"manual_check","enabled vision model still requires real production validation");
assert.equal(statusMap(imageFlags.checks).get("image_analysis_model_license").status,"ready");
assert.equal(statusMap(imageFlags.checks).get("image_analysis_cost").status,"manual_check");

assert.equal(checks.get("ai_agents").status,"manual_check");
assert.equal(checks.get("prime_schema").status,"manual_check","secret presence must not prove production migrations are applied");
assert.match(checks.get("prime_schema").detail,/does not prove production migrations and RLS schema are applied/);
assert.equal(checks.get("payments").status,"needs_configuration","sandbox endpoint must not be reported as live-ready");
assert.match(checks.get("payments").detail,/sandbox or a non-production endpoint/);
assert.equal(checks.get("image_model_license").status,"manual_check");
assert.match(checks.get("image_model_license").detail,/commercial SaaS use of FLUX\.2 Klein 9B has not been verified/);
assert.equal(checks.get("email_recovery").status,"external_dependency");
assert.equal(checks.get("sms_recovery").status,"needs_configuration");
assert.equal(checks.get("turnstile").status,"manual_check");
assert.equal(checks.get("leaked_password_protection").status,"manual_check");
assert.equal(checks.get("firecrawl").status,"security_disabled");
assert.equal(checks.get("mcp").status,"security_disabled");
assert.equal(checks.get("automation").status,"not_implemented");
assert.equal(checks.get("google").label,"Google Workspace","English label should follow the UI language");
assert.ok(!JSON.stringify(ready).includes("google-secret"));
assert.ok(!JSON.stringify(ready).includes("iyzico-secret"));
assert.ok(!JSON.stringify(ready).includes(secretKey));

const worker=await readFile(new URL("../src/index.js",import.meta.url),"utf8");
const html=await readFile(new URL("../../index.html",import.meta.url),"utf8");
const i18n=await readFile(new URL("../../assets/app-i18n.js",import.meta.url),"utf8");
assert.match(worker,/if \(String\(body\.action\) === "admin\.readiness"\)/);
assert.match(worker,/buildAdminReadiness\(env, request, body\.language\)/);
assert.match(html,/callAdminApi\("admin\.readiness"/);
assert.match(html,/id="adminReadiness"/);
assert.match(html,/readiness-pill/);
assert.match(i18n,/"Üretim hazırlığı":"Production readiness"/);

console.log("ADMIN_READINESS_PASSED: readiness statuses, external blockers, admin-only route and secret-safe output.");
