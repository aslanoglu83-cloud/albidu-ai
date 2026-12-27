// Provider authorization metadata. Client IDs and redirect URIs are supplied by deployment config.
// No client secrets, API keys or tokens belong in this module.
export const OAUTH_PROVIDERS = Object.freeze({
 "google-workspace": {
  authorizationEndpoint:"https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint:"https://oauth2.googleapis.com/token",
  userInfoEndpoint:"https://www.googleapis.com/oauth2/v3/userinfo",
  scopes:["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/drive.metadata.readonly","https://www.googleapis.com/auth/calendar.events.readonly"],
  accessType:"offline", prompt:"consent", pkce:"S256"
 },
 github: {
  authorizationEndpoint:"https://github.com/login/oauth/authorize",
  tokenEndpoint:"https://github.com/login/oauth/access_token",
  scopes:["read:user","user:email","repo:status","public_repo"],
  pkce:"S256"
 },
 slack: {
  authorizationEndpoint:"https://slack.com/oauth/v2/authorize",
  tokenEndpoint:"https://slack.com/api/oauth.v2.access",
  scopes:["users:read","channels:read","channels:history","groups:history"],
  pkce:"S256"
 },
 dropbox: {
  authorizationEndpoint:"https://www.dropbox.com/oauth2/authorize",
  tokenEndpoint:"https://api.dropboxapi.com/oauth2/token",
  scopes:["account_info.read","files.metadata.read","files.content.read"],
  tokenAccessType:"offline", pkce:"S256"
 }
});

export const MANUAL_CREDENTIAL_PROVIDERS = Object.freeze({
 cloudflare:{credentialType:"scoped_api_token",requiredScopes:["Account.Workers Scripts:Read","Account Settings:Read"],writeScopesRequireSeparateApproval:true},
 supabase:{credentialType:"personal_access_token_or_oauth",hostSuffix:".supabase.co",writeScopesRequireSeparateApproval:true},
 firecrawl:{credentialType:"api_key"},
 automation:{credentialType:"provider_oauth_or_api_key"}
});

export function buildAuthorizationUrl({providerId,clientId,redirectUri,state,codeChallenge,config={}}) {
 const provider=OAUTH_PROVIDERS[providerId];
 if(!provider) throw new Error("Provider does not support OAuth authorization.");
 if(!clientId||!redirectUri||!state||!codeChallenge) throw new Error("OAuth client configuration is incomplete.");
 const redirect=new URL(redirectUri);
 if(redirect.protocol!=="https:"&&redirect.hostname!=="localhost") throw new Error("OAuth redirect must use HTTPS.");
 const url=new URL(provider.authorizationEndpoint);
 url.searchParams.set("client_id",clientId);
 url.searchParams.set("redirect_uri",redirect.toString());
 url.searchParams.set("response_type","code");
 url.searchParams.set("state",state);
 url.searchParams.set("code_challenge",codeChallenge);
 url.searchParams.set("code_challenge_method","S256");
 url.searchParams.set("scope",provider.scopes.join(" "));
 if(provider.accessType) url.searchParams.set("access_type",provider.accessType);
 if(provider.prompt) url.searchParams.set("prompt",provider.prompt);
 if(provider.tokenAccessType) url.searchParams.set("token_access_type",provider.tokenAccessType);
 for(const [key,value] of Object.entries(config.extraParams||{})) {
  if(["client_id","redirect_uri","response_type","state","code_challenge","code_challenge_method","scope"].includes(key)) continue;
  if(typeof value==="string"&&value.length<300) url.searchParams.set(key,value);
 }
 return url.toString();
}
