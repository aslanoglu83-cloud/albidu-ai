import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {INTEGRATION_CATALOG,getIntegration,listIntegrations} from "../src/catalog.mjs";
import {createOAuthTransaction,validateOAuthCallback,assertAllowedRedirect,assertCallbackOriginMatches,assertOAuthIssuer,assertGrantedScopes,readOAuthCallbackParams} from "../src/oauth-security.mjs";
import {evaluatePermissions,assertSafeToolInvocation} from "../src/permission-policy.mjs";
import {AdapterRegistry} from "../src/adapter-registry.mjs";
import {OAUTH_PROVIDERS,MANUAL_CREDENTIAL_PROVIDERS,buildAuthorizationUrl} from "../src/oauth-providers.mjs";
import {createDefaultAdapterRegistry} from "../src/default-registry.mjs";
import {encryptCredential,decryptCredential} from "../src/credential-vault.mjs";
import {exchangeOAuthCode} from "../src/oauth-broker.mjs";
import {revokeOAuthToken} from "../src/oauth-revocation.mjs";
import {createIntegrationGateway,validateIntegrationInput,requiredPermission} from "../src/integration-gateway.mjs";
import {readBoundedResponseText} from "../src/response-utils.mjs";
import {isAdminUser} from "../../worker/src/admin-auth.mjs";
import {permissionsFromOAuthScopes} from "../src/oauth-permissions.mjs";
assert.ok(INTEGRATION_CATALOG.length>=11);
assert.equal(isAdminUser({email:"user@example.com",app_metadata:{role:"admin"}}),true);
assert.equal(isAdminUser({email:"Admin@Example.com",app_metadata:{}}, "admin@example.com"),true);
assert.equal(isAdminUser({email:"user@example.com",app_metadata:{}}, "admin@example.com"),false);
assert.equal(isAdminUser({email:"user@example.com",app_metadata:{}}, ""),false);
assert.equal(isAdminUser({email:"user@example.com",user_metadata:{role:"admin"}}, ""),false);
for(const id of ["google-workspace","slack","supabase","github","cloudflare","firecrawl","pubmed","dropbox","automation"]) assert.ok(getIntegration(id));
assert.equal(listIntegrations({status:"available"}).some(x=>x.id==="pubmed"),true);
assert.deepEqual(OAUTH_PROVIDERS.dropbox.scopes,["account_info.read","files.metadata.read"]);
assert.deepEqual(OAUTH_PROVIDERS.github.scopes,["read:user","user:email"]);
assert.deepEqual(OAUTH_PROVIDERS.slack.scopes,["channels:read","channels:history","groups:history"]);
assert.deepEqual(
 [...permissionsFromOAuthScopes("slack",["channels:read","channels:history","groups:history"])].sort(),
 ["channels.read","messages.read","workspace.read"]
);
assert.equal(permissionsFromOAuthScopes("slack",["channels:read"]).includes("workspace.read"),true);
assert.deepEqual(
 [...permissionsFromOAuthScopes("dropbox",["account_info.read","files.metadata.read"])].sort(),
 ["account.read","files.metadata.read"]
);
assert.deepEqual(OAUTH_PROVIDERS["google-workspace"].scopes,["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/drive.metadata.readonly","https://www.googleapis.com/auth/calendar.events.readonly"]);
assert.match(getIntegration("dropbox").description,/metadata listing only/);
assert.match(getIntegration("dropbox").description,/not exposed/);
assert.equal(requiredPermission("github","list_public_repositories"),"repo.read.public");
const approvedCapabilityMappings = [
 ["google-workspace","get_profile","profile.read"],
 ["google-workspace","search_gmail","gmail.read"],
 ["google-workspace","list_drive_files","drive.files.read"],
 ["google-workspace","list_calendar_events","calendar.read"],
 ["slack","auth_test","workspace.read"],
 ["slack","list_channels","channels.read"],
 ["slack","read_channel_history","messages.read"],
 ["github","list_workflow_runs","actions.read.public"],
 ["supabase","list_projects","projects.read"],
 ["cloudflare","list_accounts","accounts.read"],
 ["cloudflare","list_workers","workers.read"],
 ["dropbox","get_current_account","account.read"],
 ["dropbox","list_folder","files.metadata.read"],
 ["pubmed","search_literature","literature.search"],
 ["pubmed","fetch_record","literature.fetch"]
];
for (const [provider,tool,permission] of approvedCapabilityMappings) {
 assert.equal(requiredPermission(provider,tool),permission,provider + "." + tool + " permission mapping");
}
const catalogCapabilityAllowlist = {
 "google-workspace":["profile.read","gmail.read","drive.files.read","calendar.read"],
 slack:["workspace.read","channels.read","messages.read"],
 github:["profile.read","repo.read.public","actions.read.public"],
 supabase:["projects.read"],
 cloudflare:["accounts.read","workers.read"],
 dropbox:["account.read","files.metadata.read"],
 pubmed:["literature.search","literature.fetch"]
};
for (const [provider,permissions] of Object.entries(catalogCapabilityAllowlist)) {
 assert.deepEqual([...getIntegration(provider).permissions].sort(),[...permissions].sort(),provider + " catalog permission allowlist");
}

const catalogWritePermissions = INTEGRATION_CATALOG.flatMap(provider =>
 provider.permissions.filter(permission => /\.(?:write|run|dispatch|apply|manage|create|send|draft|invoke)$/.test(permission))
  .map(permission => provider.id + ":" + permission)
);
assert.deepEqual(catalogWritePermissions, [], "Provider catalog must not advertise unimplemented write or execution capabilities.");
const workerOAuthSource=await readFile(new URL("../../worker/src/integrations-api.js",import.meta.url),"utf8");
const identityFunction=workerOAuthSource.slice(workerOAuthSource.indexOf("async function verifyProviderToken"),workerOAuthSource.indexOf("async function saveConnectedTokens"));
assert.match(identityFunction,/redirect:\s*"error"/,"identity verification must reject redirects");
const refreshFunction=workerOAuthSource.slice(workerOAuthSource.indexOf("refreshCredential: async"),workerOAuthSource.indexOf("refreshCredential: async")+10000);
assert.match(refreshFunction,/redirect:\s*"error"/,"OAuth refresh must reject redirects");
const tx=await createOAuthTransaction();
assert.equal(tx.codeChallengeMethod,"S256");
assert.equal(validateOAuthCallback({expectedState:tx.state,receivedState:tx.state,transaction:tx}).ok,true);
assert.equal(validateOAuthCallback({expectedState:tx.state,receivedState:"wrong",transaction:tx}).reason,"state_mismatch");
assert.equal(validateOAuthCallback({expectedState:tx.state,receivedState:tx.state,transaction:tx,now:tx.expiresAt+1}).reason,"transaction_expired");
assert.equal(assertAllowedRedirect("https://app.example.com/oauth/callback",["https://app.example.com/oauth/callback"]),"https://app.example.com/oauth/callback");
assert.throws(()=>assertAllowedRedirect("https://evil.example/callback",["https://app.example.com/oauth/callback"]));
assert.equal(assertCallbackOriginMatches("https://worker.example/integrations/oauth/callback?code=authorization-code&state=random-state","https://worker.example/integrations/oauth/callback"),true);
assert.throws(()=>assertCallbackOriginMatches("https://worker.example/other/callback?code=x&state=y","https://worker.example/integrations/oauth/callback"));
assert.throws(()=>assertCallbackOriginMatches("https://worker.example/integrations/oauth/callback#fragment","https://worker.example/integrations/oauth/callback"));
assert.equal(assertGrantedScopes(["read:user","user:email"],["user:email","read:user"]),true);
assert.throws(()=>assertGrantedScopes(["read:user","user:email"],["read:user"]));
assert.throws(()=>assertGrantedScopes(["read:user"],["read:user","repo"]));
assert.equal(assertGrantedScopes(
 ["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly"],
 ["openid","https://www.googleapis.com/auth/userinfo.email","https://www.googleapis.com/auth/userinfo.profile","https://www.googleapis.com/auth/gmail.readonly"]
),true);
assert.throws(()=>assertGrantedScopes(
 ["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly"],
 ["openid","https://www.googleapis.com/auth/userinfo.email","https://www.googleapis.com/auth/userinfo.profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/drive"]
));
assert.throws(()=>assertCallbackOriginMatches("https://attacker.example/integrations/oauth/callback","https://worker.example/integrations/oauth/callback"));
assert.throws(()=>assertCallbackOriginMatches("http://worker.example/integrations/oauth/callback","https://worker.example/integrations/oauth/callback"));
assert.throws(()=>assertCallbackOriginMatches("https://worker.example.evil/integrations/oauth/callback","https://worker.example/integrations/oauth/callback"));
const callbackParams=readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?code=auth-code-123&state=sssssssssssssssssssssssssssssssssssssssssss");
assert.equal(callbackParams.ok,true);
assert.equal(readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?code=x&code=y&state=sssssssssssssssssssssssssssssssssssssssssss").reason,"invalid_callback");
assert.equal(readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?error=access_denied&state=sssssssssssssssssssssssssssssssssssssssssss").reason,"provider_denied");
assert.equal(readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?code=auth-code-123").reason,"invalid_callback");
assert.equal(assertOAuthIssuer("github","https://github.com/login/oauth"),true);
assert.equal(assertOAuthIssuer("github",null),true);
assert.throws(()=>assertOAuthIssuer("github","https://attacker.example"),/issuer/);
const githubIssuerCallback=readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?code=auth-code-123&state=sssssssssssssssssssssssssssssssssssssssssss&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth");
assert.equal(githubIssuerCallback.ok,true);
assert.equal(githubIssuerCallback.issuer,"https://github.com/login/oauth");
assert.equal(readOAuthCallbackParams("https://worker.example/integrations/oauth/callback?code=auth-code-123&state=sssssssssssssssssssssssssssssssssssssssssss&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth&iss=https%3A%2F%2Fattacker.example").reason,"invalid_callback");
const p=evaluatePermissions({requested:["repo.read.public","repo.contents.write"],granted:["repo.read.public","repo.contents.write"]});
assert.deepEqual(p.allowed,["repo.read.public"]); assert.equal(p.requiresConfirmation,true);

assert.deepEqual(validateIntegrationInput({query:"hello"}),{bytes:17});
assert.throws(()=>validateIntegrationInput(Object.assign(Object.create(null),{query:"x"})),/plain JSON object/);
assert.throws(()=>validateIntegrationInput({query:"x".repeat(13*1024)}),/size limit/);
assert.throws(()=>validateIntegrationInput({nested:{a:{b:{c:{d:{e:{f:{g:{h:{i:1}}}}}}}}}}),/nesting/);
assert.throws(()=>validateIntegrationInput(JSON.parse('{"__proto__":{"polluted":true}}')),/forbidden property/);
assert.throws(()=>assertSafeToolInvocation({tool:"deploy",permission:"workers.deploy",grantedPermissions:["workers.deploy"]}));
assert.equal(assertSafeToolInvocation({tool:"deploy",permission:"workers.deploy",grantedPermissions:["workers.deploy"],approvedHighRisk:["workers.deploy"]}),true);
assert.ok(OAUTH_PROVIDERS["google-workspace"].scopes.includes("https://www.googleapis.com/auth/gmail.readonly"));
assert.deepEqual(OAUTH_PROVIDERS.github.scopes,["read:user","user:email"]);
assert.equal((await import("../src/integration-gateway.mjs")).requiredPermission("github","get_repository"),"repo.read.public");
const authUrl=new URL(buildAuthorizationUrl({providerId:"github",clientId:"client-id",redirectUri:"https://app.example.com/oauth/callback",state:"state-token",codeChallenge:"challenge"}));
assert.equal(authUrl.searchParams.get("code_challenge_method"),"S256");
assert.equal(authUrl.searchParams.get("redirect_uri"),"https://app.example.com/oauth/callback");
assert.ok(MANUAL_CREDENTIAL_PROVIDERS.cloudflare);
assert.throws(()=>buildAuthorizationUrl({providerId:"unknown",clientId:"x",redirectUri:"https://app.example.com/cb",state:"s",codeChallenge:"c"}));
const registry=new AdapterRegistry();
registry.register({id:"mock-provider",health:async()=>({ok:true}),discoverTools:async()=>[],invoke:async({toolName})=>({toolName,ok:true})});
assert.deepEqual(await registry.invoke({integrationId:"mock-provider",toolName:"ping",permission:"mock.ping",input:{},context:{userId:"user-1",grantedPermissions:["mock.ping"]}}),{toolName:"ping",ok:true});
assert.throws(()=>registry.register({id:"broken"}));
await assert.rejects(()=>registry.invoke({integrationId:"mock-provider",toolName:"ping",permission:"admin.delete",input:{},context:{userId:"user-1",grantedPermissions:[]}}));
const oauthTx=await createOAuthTransaction({providerId:"github",redirectUri:"https://app.example.com/oauth/callback",redirectAllowlist:["https://app.example.com/oauth/callback"]});
let tokenExchangeBody="",tokenExchangeInit=null;
const exchanged=await exchangeOAuthCode({
 providerId:"github",code:"authorization-code",expectedState:oauthTx.state,receivedState:oauthTx.state,
 transaction:oauthTx,clientId:"github-client",clientSecret:"server-secret",
 fetchImpl:async(url,init)=>{tokenExchangeBody=init.body;tokenExchangeInit=init;return new Response(JSON.stringify({access_token:"gho_mock_token_12345",token_type:"bearer",scope:"read:user public_repo"}),{status:200});}
});
assert.equal(exchanged.accessToken,"gho_mock_token_12345");
assert.match(tokenExchangeBody,/code_verifier=/);
assert.equal(tokenExchangeInit.redirect,"error","OAuth code exchange must reject redirects");
const scopeOmitted=await exchangeOAuthCode({
 providerId:"github",code:"authorization-code",expectedState:oauthTx.state,receivedState:oauthTx.state,
 transaction:oauthTx,clientId:"github-client",
 fetchImpl:async()=>new Response(JSON.stringify({access_token:"gho_mock_token_12345",token_type:"bearer"}),{status:200})
});
assert.deepEqual(scopeOmitted.scope,[]);
await assert.rejects(()=>exchangeOAuthCode({providerId:"github",code:"authorization-code",expectedState:oauthTx.state,receivedState:oauthTx.state,transaction:oauthTx,clientId:"github-client",fetchImpl:async()=>new Response("x".repeat(262145),{headers:{"content-length":"262145"}})}),/size limit/,"OAuth exchange response must be size-limited");
await assert.rejects(()=>exchangeOAuthCode({providerId:"github",code:"authorization-code",expectedState:"expected",receivedState:"attacker",transaction:oauthTx,clientId:"x",fetchImpl:async()=>{throw new Error("must not call");}}));
const gatewayRegistry=new AdapterRegistry();
gatewayRegistry.register({id:"github",health:async()=>({ok:false}),discoverTools:async()=>["get_repository"],invoke:async({context})=>({userId:context.userId,token:context.credentials.accessToken})});
const audit=[];
const rateChecks=[];
const gateway=createIntegrationGateway({
 registry:gatewayRegistry,
 rateLimit:async args=>{rateChecks.push(args);return true;},
 loadConnection:async({userId,connectionId})=>({id:connectionId,user_id:"user-1",provider_id:"github",status:"connected",granted_permissions:["repo.read.public"]}),
 loadCredential:async()=>({access_token_ciphertext:"cipher",access_token_iv:"iv",encryption_key_version:"v1",token_expires_at:null}),
 decryptCredential:async()=> "github-access-token",
 recordAudit:async row=>audit.push(row)
});
assert.deepEqual(await gateway.invoke({userId:"user-1",connectionId:"conn-1",providerId:"github",toolName:"get_repository"}),{userId:"user-1",token:"github-access-token"});
await assert.rejects(()=>gateway.invoke({userId:"user-2",connectionId:"conn-1",providerId:"github",toolName:"get_repository"}));
assert.equal(audit.length,2);
assert.equal(audit[0].outcome,"success");
assert.equal(audit[1].outcome,"denied");
assert.equal(audit[0].safe_metadata.input_bytes,2);
assert.equal(audit[0].safe_metadata.adapter_invoked,true);
assert.deepEqual(rateChecks.slice(0,2).map(x=>x.scope),["user","tool"]);
await assert.rejects(()=>gateway.invoke({userId:"user-1",connectionId:"conn-1",providerId:"github",toolName:"get_repository",input:{query:"x".repeat(13*1024)}}),/size limit/);
assert.equal(audit.at(-1).outcome,"denied");
assert.equal(audit.at(-1).safe_metadata.input_bytes,0);
let refreshCalled=false;
const refreshingGateway=createIntegrationGateway({
 registry:gatewayRegistry,
 loadConnection:async({userId,connectionId})=>({id:connectionId,user_id:userId,provider_id:"github",status:"connected",granted_permissions:["repo.read.public"]}),
 loadCredential:async()=>({access_token_ciphertext:"old-cipher",access_token_iv:"iv",encryption_key_version:"v1",token_expires_at:"2000-01-01T00:00:00.000Z"}),
 refreshCredential:async({row})=>{refreshCalled=true;return {...row,access_token_ciphertext:"new-cipher",token_expires_at:null};},
 decryptCredential:async({ciphertext})=>ciphertext==="new-cipher"?"fresh-access-token":"stale-access-token",
 recordAudit:async()=>{}
});
assert.deepEqual(await refreshingGateway.invoke({userId:"user-1",connectionId:"conn-2",providerId:"github",toolName:"get_repository"}),{userId:"user-1",token:"fresh-access-token"});
assert.equal(refreshCalled,true);
let googleRevokeRequest;
const googleRevoked=await revokeOAuthToken({
 providerId:"google-workspace",accessToken:"google-access",refreshToken:"google-refresh",
 fetchImpl:async(url,init)=>{googleRevokeRequest={url,init};return new Response("",{status:200});}
});
assert.equal(googleRevoked.revoked,true);
assert.equal(googleRevokeRequest.url,"https://oauth2.googleapis.com/revoke");
assert.match(googleRevokeRequest.init.body,/token=google-refresh/);
assert.equal(googleRevokeRequest.init.redirect,"error");
const googleAlreadyRevoked=await revokeOAuthToken({
 providerId:"google-workspace",accessToken:"expired-token",
 fetchImpl:async()=>new Response(JSON.stringify({error:"invalid_token"}),{status:400})
});
assert.equal(googleAlreadyRevoked.alreadyInactive,true);
await assert.rejects(()=>revokeOAuthToken({
 providerId:"google-workspace",accessToken:"token",
 fetchImpl:async()=>new Response(JSON.stringify({error:"invalid_request"}),{status:400})
}));

let githubRevokeRequest;
const githubRevoked=await revokeOAuthToken({
 providerId:"github",accessToken:"github-access",clientId:"client-id",clientSecret:"client-secret",
 fetchImpl:async(url,init)=>{githubRevokeRequest={url,init};return new Response(null,{status:204});}
});
assert.equal(githubRevoked.revoked,true);
assert.equal(githubRevokeRequest.init.method,"DELETE");
assert.equal(githubRevokeRequest.init.redirect,"error");
await assert.rejects(()=>revokeOAuthToken({
 providerId:"github",accessToken:"github-access",clientId:"client-id",clientSecret:"client-secret",
 fetchImpl:async()=>new Response("",{status:404})
}));
assert.equal(JSON.parse(githubRevokeRequest.init.body).access_token,"github-access");
assert.match(githubRevokeRequest.init.headers.Authorization,/^Basic /);

let slackRevokeRequest;
const slackRevoked=await revokeOAuthToken({
 providerId:"slack",accessToken:"slack-access",
 fetchImpl:async(url,init)=>{slackRevokeRequest={url,init};return new Response(JSON.stringify({ok:true}),{status:200});}
});
assert.equal(slackRevoked.revoked,true);
assert.equal(slackRevokeRequest.init.headers.Authorization,"Bearer slack-access");
assert.equal(slackRevokeRequest.init.redirect,"error");
await assert.rejects(()=>revokeOAuthToken({providerId:"slack",accessToken:"slack-access",fetchImpl:async()=>new Response("x".repeat(262145),{headers:{"content-length":"262145"}})}),/size limit/,"OAuth revocation response must be size-limited");
assert.deepEqual(await revokeOAuthToken({providerId:"dropbox",accessToken:"token"}),{supported:false,revoked:false,reason:"provider_not_supported"});
await assert.rejects(()=>revokeOAuthToken({providerId:"slack",accessToken:"token",fetchImpl:async()=>new Response(JSON.stringify({ok:false,error:"invalid_auth"}),{status:200})}));

const rawKey=crypto.getRandomValues(new Uint8Array(32));
const keyBase64=btoa(String.fromCharCode(...rawKey));
const vaultContext={keyBase64,keyVersion:"v1",userId:"user-1",connectionId:"connection-1",providerId:"github",tokenKind:"access"};
const encrypted=await encryptCredential({...vaultContext,plaintext:"secret-access-token"});
assert.match(encrypted.ciphertext,/^\\x[0-9a-f]+$/);
assert.equal(await decryptCredential({...vaultContext,ciphertext:encrypted.ciphertext,iv:encrypted.iv}),"secret-access-token");
await assert.rejects(()=>decryptCredential({...vaultContext,userId:"other-user",ciphertext:encrypted.ciphertext,iv:encrypted.iv}));
const defaults=createDefaultAdapterRegistry({fetchImpl:async()=>({ok:true,status:200,headers:{get:()=>null},text:async()=>"{}"})});
assert.deepEqual(defaults.list(),["cloudflare","dropbox","firecrawl","github","google-workspace","pubmed","slack","supabase"]);
assert.equal((await defaults.get("github").health()).connected,false);
const boundedResponse = body => new Response(body, {headers:{"content-type":"application/json"}});
assert.equal(await readBoundedResponseText(boundedResponse('{"ok":true}'), 32), '{"ok":true}');
await assert.rejects(()=>readBoundedResponseText(new Response("x".repeat(2048),{headers:{"content-length":"2048"}}),1024),/size limit/);
await assert.rejects(()=>readBoundedResponseText(boundedResponse("x".repeat(2048)),1024),/size limit/);
await assert.rejects(()=>readBoundedResponseText(boundedResponse(new Uint8Array([0xff,0xfe])),1024),/UTF-8/);
await assert.rejects(async()=>{const raw=await readBoundedResponseText(boundedResponse("null"),1024);const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object")throw new Error("invalid response");},/invalid response/);
let failedRefreshAdapterCalls=0;
const failedRefreshRegistry=new AdapterRegistry();
failedRefreshRegistry.register({id:"github",health:async()=>({}),discoverTools:async()=>[],invoke:async()=>{failedRefreshAdapterCalls++;return {ok:true};}});
const failedRefreshGateway=createIntegrationGateway({registry:failedRefreshRegistry,loadConnection:async({userId,connectionId})=>({id:connectionId,user_id:userId,provider_id:"github",status:"connected",granted_permissions:["repo.read.public"]}),loadCredential:async()=>({access_token_ciphertext:"expired",access_token_iv:"iv",encryption_key_version:"v1",token_expires_at:"2000-01-01T00:00:00.000Z"}),refreshCredential:async()=>{throw new Error("OAuth refresh failed; reconnect may be required.");},decryptCredential:async()=>"must-not-be-used",recordAudit:async()=>{}});
await assert.rejects(()=>failedRefreshGateway.invoke({userId:"u1",connectionId:"c-fail",providerId:"github",toolName:"get_repository"}),/OAuth refresh failed/);
assert.equal(failedRefreshAdapterCalls,0,"provider adapter must not run after refresh failure");
let refreshInFlight=0,maxRefreshInFlight=0,refreshCalls=0;
const concurrentRefreshRegistry=new AdapterRegistry();
concurrentRefreshRegistry.register({id:"github",health:async()=>({}),discoverTools:async()=>[],invoke:async()=>({ok:true})});
const concurrentGateway=createIntegrationGateway({registry:concurrentRefreshRegistry,loadConnection:async({userId,connectionId})=>({id:connectionId,user_id:userId,provider_id:"github",status:"connected",granted_permissions:["repo.read.public"]}),loadCredential:async()=>({access_token_ciphertext:"expired",access_token_iv:"iv",encryption_key_version:"v1",token_expires_at:"2000-01-01T00:00:00.000Z"}),refreshCredential:async()=>{refreshCalls++;refreshInFlight++;maxRefreshInFlight=Math.max(maxRefreshInFlight,refreshInFlight);await new Promise(resolve=>setTimeout(resolve,15));refreshInFlight--;return {access_token_ciphertext:"fresh",access_token_iv:"iv",encryption_key_version:"v1",token_expires_at:null};},decryptCredential:async()=>"fresh-access-token",recordAudit:async()=>{}});
await Promise.all([1,2].map(()=>concurrentGateway.invoke({userId:"u1",connectionId:"c-concurrent",providerId:"github",toolName:"get_repository"})));
assert.equal(refreshCalls,2,"gateway delegates serialization to the storage refresh-lock implementation");
assert.equal(maxRefreshInFlight,2,"gateway itself does not serialize refreshes; database lock must do so");
console.log("Integration foundation tests passed.");
