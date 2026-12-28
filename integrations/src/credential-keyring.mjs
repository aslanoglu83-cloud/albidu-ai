// Resolve versioned AES-256-GCM keys for the integration Worker.
// INTEGRATION_ENCRYPTION_KEY is always the active key.
// INTEGRATION_ENCRYPTION_KEYRING is a JSON object of retained old keys by version.
function decodeBase64(value) {
  const normalized=String(value||"").replace(/-/g,"+").replace(/_/g,"/");
  const binary=atob(normalized);
  return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
function validateKey(value,label) {
  if(typeof value!=="string"||!value) throw new Error("Integration encryption key is missing for "+label+".");
  let bytes;
  try { bytes=decodeBase64(value); } catch { throw new Error("Integration encryption key is not valid base64 for "+label+"."); }
  if(bytes.length!==32) throw new Error("Integration encryption key must decode to exactly 32 bytes for "+label+".");
  return value;
}
export function resolveIntegrationKeyring(env) {
  const activeVersion=typeof env.INTEGRATION_ACTIVE_KEY_VERSION==="string"&&env.INTEGRATION_ACTIVE_KEY_VERSION.trim()
    ? env.INTEGRATION_ACTIVE_KEY_VERSION.trim() : "v1";
  if(!/^[a-zA-Z0-9._-]{1,64}$/.test(activeVersion)) throw new Error("Integration active key version is invalid.");
  const activeKey=validateKey(env.INTEGRATION_ENCRYPTION_KEY,activeVersion);
  let retained={};
  if(env.INTEGRATION_ENCRYPTION_KEYRING) {
    try { retained=JSON.parse(env.INTEGRATION_ENCRYPTION_KEYRING); }
    catch { throw new Error("Integration encryption keyring configuration is invalid JSON."); }
    if(!retained||typeof retained!=="object"||Array.isArray(retained)) throw new Error("Integration encryption keyring must be a version-to-key object.");
  }
  const keys=Object.create(null);
  for(const [version,key] of Object.entries(retained)) {
    if(!/^[a-zA-Z0-9._-]{1,64}$/.test(version)) throw new Error("Integration keyring contains an invalid version.");
    keys[version]=validateKey(key,version);
  }
  keys[activeVersion]=activeKey;
  return Object.freeze({activeVersion,activeKey,keys:Object.freeze(keys)});
}
export function getIntegrationKey(env,version) {
  const ring=resolveIntegrationKeyring(env);
  const selected=version||ring.activeVersion;
  const key=ring.keys[selected];
  if(!key) throw new Error("Integration encryption key version is unavailable: "+selected+".");
  return key;
}
