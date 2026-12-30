import assert from "node:assert/strict";
import {randomBytes,webcrypto} from "node:crypto";
import {resolveIntegrationKeyring,getIntegrationKey} from "../src/credential-keyring.mjs";
const oldKey=randomBytes(32).toString("base64");
const activeKey=randomBytes(32).toString("base64");
const env={
  INTEGRATION_ENCRYPTION_KEY:activeKey,
  INTEGRATION_ACTIVE_KEY_VERSION:"staging-v2",
  INTEGRATION_ENCRYPTION_KEYRING:JSON.stringify({"v1":oldKey})
};
const ring=resolveIntegrationKeyring(env);
assert.equal(ring.activeVersion,"staging-v2");
assert.equal(ring.activeKey,activeKey);
assert.equal(getIntegrationKey(env,"v1"),oldKey);
assert.equal(getIntegrationKey(env,"staging-v2"),activeKey);
assert.throws(()=>getIntegrationKey(env,"retired-v0"),/unavailable/);
assert.throws(()=>resolveIntegrationKeyring({...env,INTEGRATION_ENCRYPTION_KEY:"bad"}),/exactly 32 bytes/);
assert.throws(()=>resolveIntegrationKeyring({...env,INTEGRATION_ENCRYPTION_KEYRING:"not-json"}),/invalid JSON/);
assert.throws(()=>resolveIntegrationKeyring({...env,INTEGRATION_ENCRYPTION_KEYRING:JSON.stringify({bad:"bad"})}),/exactly 32 bytes/);
console.log("Credential keyring tests passed: active version, retained old-key lookup and fail-closed configuration validation.");
