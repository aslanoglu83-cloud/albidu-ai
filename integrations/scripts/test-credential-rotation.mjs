[Reading 56 lines from start (total: 56 lines, 0 remaining)]

import assert from "node:assert/strict";
import {webcrypto,randomBytes} from "node:crypto";
import {encryptCredential,decryptCredential} from "../src/credential-vault.mjs";
import {rotateIntegrationCredentialKeys} from "../src/credential-rotation.mjs";

const cryptoApi=webcrypto;
const oldKey=randomBytes(32).toString("base64");
const newKey=randomBytes(32).toString("base64");
const oldVersion="staging-v1",newVersion="staging-v2";
const base={connection_id:"connection-1",user_id:"user-1",provider_id:"github",encryption_key_version:oldVersion};
const context={userId:"user-1",connectionId:"connection-1",providerId:"github"};
const access=await encryptCredential({plaintext:"access-token-secret",keyBase64:oldKey,keyVersion:oldVersion,...context,tokenKind:"access",cryptoApi});
const refresh=await encryptCredential({plaintext:"refresh-token-secret",keyBase64:oldKey,keyVersion:oldVersion,...context,tokenKind:"refresh",cryptoApi});
const row={...base,access_token_ciphertext:access.ciphertext,access_token_iv:access.iv,refresh_token_ciphertext:refresh.ciphertext,refresh_token_iv:refresh.iv};
let stored={...row};
let updateCalls=0;
const store={
 async listBatch({afterConnectionId,targetKeyVersion}) {
  assert.equal(targetKeyVersion,newVersion);
  return afterConnectionId?{rows:[],nextCursor:null}:{rows:[{...stored}],nextCursor:null};
 },
 async updateIfUnchanged({connectionId,expected,updates}) {
  updateCalls++;
  assert.equal(connectionId,base.connection_id);
  if(stored.encryption_key_version!==expected.encryption_key_version ||
     stored.access_token_ciphertext!==expected.access_token_ciphertext ||
     stored.refresh_token_ciphertext!==expected.refresh_token_ciphertext) return false;
  stored={...stored,...updates};
  return true;
 }
};
const stats=await rotateIntegrationCredentialKeys({store,activeKeyBase64:newKey,activeKeyVersion:newVersion,keyring:{[oldVersion]:oldKey},cryptoApi});
assert.deepEqual(stats,{scanned:1,rotated:1,alreadyCurrent:0,conflicts:0});
assert.equal(updateCalls,1);
assert.equal(stored.encryption_key_version,newVersion);
assert.equal(await decryptCredential({ciphertext:stored.access_token_ciphertext,iv:stored.access_token_iv,keyBase64:newKey,keyVersion:newVersion,...context,tokenKind:"access",cryptoApi}),"access-token-secret");
assert.equal(await decryptCredential({ciphertext:stored.refresh_token_ciphertext,iv:stored.refresh_token_iv,keyBase64:newKey,keyVersion:newVersion,...context,tokenKind:"refresh",cryptoApi}),"refresh-token-secret");
await assert.rejects(()=>decryptCredential({ciphertext:stored.access_token_ciphertext,iv:stored.access_token_iv,keyBase64:oldKey,keyVersion:oldVersion,...context,tokenKind:"access",cryptoApi}));

const conflictStore={
 async listBatch(){return {rows:[{...row}],nextCursor:null};},
 async updateIfUnchanged(){return false;}
};
const conflict=await rotateIntegrationCredentialKeys({store:conflictStore,activeKeyBase64:newKey,activeKeyVersion:newVersion,keyring:{[oldVersion]:oldKey},cryptoApi});
assert.deepEqual(conflict,{scanned:1,rotated:0,alreadyCurrent:0,conflicts:1});

const currentStore={
 async listBatch(){return {rows:[{...stored}],nextCursor:null};},
 async updateIfUnchanged(){throw new Error("must not rewrite current-key row");}
};
const current=await rotateIntegrationCredentialKeys({store:currentStore,activeKeyBase64:newKey,activeKeyVersion:newVersion,keyring:{[oldVersion]:oldKey},cryptoApi});
assert.deepEqual(current,{scanned:1,rotated:0,alreadyCurrent:1,conflicts:0});

const missingKeyStore={async listBatch(){return {rows:[{...row}],nextCursor:null};},async updateIfUnchanged(){throw new Error("must fail before storage update");}};
await assert.rejects(()=>rotateIntegrationCredentialKeys({store:missingKeyStore,activeKeyBase64:newKey,activeKeyVersion:newVersion,keyring:{},cryptoApi}),/key for stored version/);
console.log("Credential key rotation tests passed: access and refresh re-encryption, old-key rejection, compare-and-swap conflict handling, idempotent current-key skip and missing-key fail-closed.");

[executed on device: DESKTOP-UANQ3JH (62d89306-3d35-4567-96f8-aecc1dbafc8a)]