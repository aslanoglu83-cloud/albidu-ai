import {OAUTH_PROVIDERS} from "./oauth-providers.mjs";
import {validateOAuthCallback} from "./oauth-security.mjs";
import {readBoundedResponseText} from "./response-utils.mjs";

const MAX_CODE_LENGTH=2048;
export async function exchangeOAuthCode({
 providerId,code,expectedState,receivedState,transaction,clientId,clientSecret,
 fetchImpl=globalThis.fetch,timeoutMs=12000,now=Date.now()
}) {
 const provider=OAUTH_PROVIDERS[providerId];
 if(!provider) throw new Error("Unsupported OAuth provider.");
 if(typeof code!=="string"||code.length<4||code.length>MAX_CODE_LENGTH) throw new Error("Invalid OAuth authorization code.");
 if(typeof clientId!=="string"||!clientId) throw new Error("OAuth client ID is not configured.");
 if(typeof fetchImpl!=="function") throw new Error("Fetch implementation unavailable.");
 if(!transaction||transaction.providerId!==providerId||typeof transaction.redirectUri!=="string"||!transaction.redirectUri) throw new Error("OAuth transaction provider or redirect binding mismatch.");
 const validation=validateOAuthCallback({expectedState,receivedState,transaction,now});
 if(!validation.ok) throw new Error("OAuth callback rejected: "+validation.reason);
 const form=new URLSearchParams({
  grant_type:"authorization_code",code,client_id:clientId,
  redirect_uri:transaction.redirectUri||""
 });
 if(transaction.codeVerifier) form.set("code_verifier",transaction.codeVerifier);
 if(clientSecret) form.set("client_secret",clientSecret);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 let payload;
 try {
  const response=await fetchImpl(provider.tokenEndpoint,{
   method:"POST",
   headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},
   body:form.toString(),redirect: "manual",signal:controller.signal
  });
  const raw=await readBoundedResponseText(response,256*1024);
  try{payload=raw?JSON.parse(raw):{};}catch{throw new Error("OAuth provider returned an invalid response.");}
  if(!response.ok) throw new Error("OAuth token exchange failed with HTTP "+response.status+".");
 } finally { clearTimeout(timer); }
 if(payload?.ok===false) throw new Error("OAuth provider rejected the authorization exchange.");
 if(typeof payload?.access_token!=="string"||payload.access_token.length<8) throw new Error("OAuth provider response did not contain a valid access token.");
 const expiresIn=Number(payload.expires_in);
 return {
  accessToken:payload.access_token,
  refreshToken:typeof payload.refresh_token==="string"?payload.refresh_token:null,
  tokenType:typeof payload.token_type==="string"?payload.token_type:"Bearer",
  scope:typeof payload.scope==="string"?payload.scope.split(/[ ,]+/).filter(Boolean):[],
  expiresAt:Number.isFinite(expiresIn)&&expiresIn>0?now+expiresIn*1000:null
 };
}
