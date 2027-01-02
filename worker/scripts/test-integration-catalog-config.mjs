import assert from "node:assert/strict";
import { handleIntegrationsApi } from "../src/integrations-api.js";

const request = new Request("https://api.example.com/");
const user = {id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",email:"test@example.com"};
async function catalog(env) {
  const response = await handleIntegrationsApi({
    request, env, user, body:{action:"integrations.catalog"}, cors:{}
  });
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.success,true);
  return new Map(result.integrations.map(item=>[item.id,item]));
}

const missing=await catalog({});
assert.equal(missing.get("pubmed").status,"available");
assert.equal(missing.get("google-workspace").status,"configuration_required");
assert.match(missing.get("google-workspace").configurationIssue,/Client ID\/Secret/);
assert.equal(missing.get("dropbox").status,"configuration_required");
assert.equal(missing.get("firecrawl").status,"planned");
assert.equal(missing.get("mcp-servers").status,"planned");

const key=btoa("0123456789abcdef0123456789abcdef");
const configuredEnv={
  INTEGRATION_ENCRYPTION_KEY:key,
  INTEGRATION_ACTIVE_KEY_VERSION:"v1",
  INTEGRATION_OAUTH_REDIRECT_URI:"https://api.example.com/integrations/oauth/callback",
  INTEGRATION_RATE_LIMITER:{limit:async()=>({success:true})},
  GOOGLE_CLIENT_ID:"google-client-id",
  GOOGLE_CLIENT_SECRET:"google-client-secret",
  GITHUB_CLIENT_ID:"github-client-id",
  GITHUB_CLIENT_SECRET:"github-client-secret",
  SLACK_CLIENT_ID:"slack-client-id",
  SLACK_CLIENT_SECRET:"slack-client-secret",
  DROPBOX_CLIENT_ID:"dropbox-client-id",
  DROPBOX_CLIENT_SECRET:"dropbox-client-secret"
};
const configured=await catalog(configuredEnv);
for(const id of ["google-workspace","github","slack","dropbox","supabase","cloudflare"]) {
  assert.equal(configured.get(id).status,"connectable",id+" should be connectable when server config is complete");
  assert.equal(configured.get(id).configurationIssue,null);
}
assert.equal(configured.get("pubmed").status,"available");

const noKey=await catalog({
  INTEGRATION_RATE_LIMITER:{limit:async()=>({success:true})},
  INTEGRATION_OAUTH_REDIRECT_URI:"https://api.example.com/integrations/oauth/callback",
  GOOGLE_CLIENT_ID:"google-client-id",GOOGLE_CLIENT_SECRET:"google-client-secret"
});
assert.equal(noKey.get("google-workspace").status,"configuration_required");
assert.match(noKey.get("google-workspace").configurationIssue,/şifreleme anahtarı/);

console.log("INTEGRATION_CATALOG_CONFIG_PASSED: OAuth and token providers are connectable only with required server configuration.");
