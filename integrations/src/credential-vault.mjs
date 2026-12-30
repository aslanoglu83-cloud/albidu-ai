// Server-side AES-256-GCM credential encryption for Cloudflare Workers / Web Crypto.
// The encryption key must be a 32-byte base64 secret in Worker environment; never ship it to clients.
function decodeBase64(value) {
 const normalized=String(value||"").replace(/-/g,"+").replace(/_/g,"/");
 const binary=atob(normalized);
 return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
function toHex(bytes) { return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join(""); }
function fromHex(value) {
 const s=String(value||"").replace(/^\\x/i,"");
 if(!s||s.length%2||!/^[0-9a-f]+$/i.test(s)) throw new Error("Invalid encrypted credential encoding.");
 return Uint8Array.from(s.match(/.{2}/g),x=>parseInt(x,16));
}
function bytesToPostgresBytea(bytes) { return "\\x"+toHex(bytes); }
function postgresByteaToBytes(value) { return fromHex(value); }
async function importKey(keyBase64,cryptoApi) {
 const raw=decodeBase64(keyBase64);
 if(raw.length!==32) throw new Error("Integration encryption key must decode to exactly 32 bytes.");
 return cryptoApi.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
function associatedData({userId,connectionId,providerId,tokenKind,keyVersion}) {
 for(const v of [userId,connectionId,providerId,tokenKind,keyVersion]) if(typeof v!=="string"||!v) throw new Error("Credential encryption context is incomplete.");
 return new TextEncoder().encode([userId,connectionId,providerId,tokenKind,keyVersion].join("|"));
}
export async function encryptCredential({plaintext,keyBase64,keyVersion,userId,connectionId,providerId,tokenKind="access",cryptoApi=globalThis.crypto}) {
 if(typeof plaintext!=="string"||!plaintext) throw new Error("Credential plaintext is required.");
 if(!cryptoApi?.subtle||!cryptoApi?.getRandomValues) throw new Error("Web Crypto API is required.");
 const key=await importKey(keyBase64,cryptoApi),iv=cryptoApi.getRandomValues(new Uint8Array(12));
 const encrypted=await cryptoApi.subtle.encrypt({name:"AES-GCM",iv,additionalData:associatedData({userId,connectionId,providerId,tokenKind,keyVersion}),tagLength:128},key,new TextEncoder().encode(plaintext));
 return {ciphertext:bytesToPostgresBytea(new Uint8Array(encrypted)),iv:bytesToPostgresBytea(iv),algorithm:"AES-256-GCM",keyVersion};
}
export async function decryptCredential({ciphertext,iv,keyBase64,keyVersion,userId,connectionId,providerId,tokenKind="access",cryptoApi=globalThis.crypto}) {
 if(!cryptoApi?.subtle) throw new Error("Web Crypto API is required.");
 const key=await importKey(keyBase64,cryptoApi);
 const decrypted=await cryptoApi.subtle.decrypt({name:"AES-GCM",iv:postgresByteaToBytes(iv),additionalData:associatedData({userId,connectionId,providerId,tokenKind,keyVersion}),tagLength:128},key,postgresByteaToBytes(ciphertext));
 return new TextDecoder().decode(decrypted);
}
