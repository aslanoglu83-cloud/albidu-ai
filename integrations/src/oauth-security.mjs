// Primitives only. OAuth exchange, token storage and refresh must run server-side.
const toBase64Url = bytes => {
 let binary=""; for (const b of bytes) binary+=String.fromCharCode(b);
 return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
};
const randomToken = (cryptoApi,n) => { const b=new Uint8Array(n); cryptoApi.getRandomValues(b); return toBase64Url(b); };
export async function createOAuthTransaction({cryptoApi=globalThis.crypto,now=Date.now(),ttlMs=600000,providerId=null,redirectUri=null,redirectAllowlist=[]}={}) {
 if (!cryptoApi?.subtle || !cryptoApi?.getRandomValues) throw new Error("Web Crypto API is required.");
 if (!Number.isSafeInteger(ttlMs)||ttlMs<60000||ttlMs>900000) throw new Error("Invalid OAuth transaction lifetime.");
 const state=randomToken(cryptoApi,32), verifier=randomToken(cryptoApi,48);
 const digest=await cryptoApi.subtle.digest("SHA-256",new TextEncoder().encode(verifier));
 const safeRedirectUri=redirectUri?assertAllowedRedirect(redirectUri,redirectAllowlist):null;
 return Object.freeze({providerId,redirectUri:safeRedirectUri,state,codeVerifier:verifier,codeChallenge:toBase64Url(new Uint8Array(digest)),codeChallengeMethod:"S256",createdAt:now,expiresAt:now+ttlMs});
}
export function validateOAuthCallback({expectedState,receivedState,transaction,now=Date.now()}) {
 if (!expectedState||!receivedState||expectedState!==receivedState) return {ok:false,reason:"state_mismatch"};
 if (!transaction||!Number.isFinite(transaction.expiresAt)||now>transaction.expiresAt) return {ok:false,reason:"transaction_expired"};
 if (typeof transaction.codeVerifier!=="string"||transaction.codeVerifier.length<43) return {ok:false,reason:"invalid_verifier"};
 return {ok:true};
}
export function assertAllowedRedirect(redirectUri,allowlist) {
 let candidate; try { candidate=new URL(redirectUri); } catch { throw new Error("Invalid redirect URI."); }
 const allowed=(allowlist||[]).some(v=>{try{const u=new URL(v);return u.origin===candidate.origin&&u.pathname===candidate.pathname&&u.search===candidate.search&&u.hash===candidate.hash;}catch{return false;}});
 if(!allowed) throw new Error("Redirect URI is not allowlisted.");
 if(candidate.protocol!=="https:"&&candidate.hostname!=="localhost") throw new Error("OAuth redirect must use HTTPS.");
 return candidate.toString();
}

export function assertCallbackOriginMatches(requestUrl,redirectUri) {
 let request,redirect;
 try { request=new URL(requestUrl); redirect=new URL(redirectUri); }
 catch { throw new Error("Invalid OAuth callback URL."); }
 if(request.protocol!=="https:"||request.origin!==redirect.origin||request.pathname!==redirect.pathname||request.hash) {
  throw new Error("OAuth callback origin or path does not match the original transaction.");
 }
 return true;
}

const GOOGLE_SCOPE_ALIASES = new Map([
 ["email","https://www.googleapis.com/auth/userinfo.email"],
 ["profile","https://www.googleapis.com/auth/userinfo.profile"]
]);
function canonicalScope(scope) {
 if(typeof scope!=="string"||!scope.trim()) throw new Error("OAuth scope response is invalid.");
 const value=scope.trim();
 return GOOGLE_SCOPE_ALIASES.get(value)||value;
}
export function assertGrantedScopes(requestedScopes,grantedScopes) {
 if(!Array.isArray(requestedScopes)||!Array.isArray(grantedScopes)) throw new Error("OAuth scope response is invalid.");
 // Google may return canonical userinfo.* URLs even when the request used
 // the OpenID Connect aliases "email" and "profile". Compare equivalent
 // grants canonically, while still rejecting every unrequested permission.
 const requested=new Set(requestedScopes.map(canonicalScope));
 const granted=new Set(grantedScopes.map(canonicalScope));
 const missing=[...requested].filter(scope=>!granted.has(scope));
 const unexpected=[...granted].filter(scope=>!requested.has(scope));
 if(missing.length||unexpected.length) throw new Error("Provider OAuth scopes do not exactly match the approved permission request.");
 return true;
}

export function assertOAuthIssuer(providerId,issuer) {
 if(issuer==null||issuer==="") return true;
 if(providerId==="github"&&issuer!=="https://github.com/login/oauth") {
  throw new Error("OAuth issuer does not match the selected provider.");
 }
 return true;
}

export function readOAuthCallbackParams(requestUrl) {
 let url;
 try { url = new URL(requestUrl); }
 catch { return { ok:false, reason:"invalid_callback" }; }
 if (url.searchParams.has("error")) {
  if (url.searchParams.getAll("error").length !== 1 || url.searchParams.has("code")) {
   return { ok:false, reason:"invalid_callback" };
  }
  return { ok:false, reason:"provider_denied" };
 }
 const codes = url.searchParams.getAll("code");
 const states = url.searchParams.getAll("state");
 const issuers = url.searchParams.getAll("iss");
 if (codes.length !== 1 || states.length !== 1 || issuers.length > 1) return { ok:false, reason:"invalid_callback" };
 const code = codes[0], state = states[0];
 if (code.length < 4 || code.length > 2048 || state.length < 32 || state.length > 128) {
  return { ok:false, reason:"invalid_callback" };
 }
 return { ok:true, code, state, issuer:issuers[0]||null };
}
