[Reading 113 lines from start (total: 113 lines, 0 remaining)]

import {decryptCredential,encryptCredential} from "./credential-vault.mjs";

const TOKEN_FIELDS = Object.freeze([
  {kind:"access",ciphertext:"access_token_ciphertext",iv:"access_token_iv"},
  {kind:"refresh",ciphertext:"refresh_token_ciphertext",iv:"refresh_token_iv"}
]);

function requiredString(value,label) {
  if(typeof value!=="string"||!value) throw new Error("Credential rotation requires "+label+".");
  return value;
}

/**
 * Re-encrypts credential rows from their recorded key version to the active version.
 *
 * Store contract:
 * - listBatch({afterConnectionId,limit,targetKeyVersion}) returns
 *   {rows:Array<CredentialRow>, nextCursor:string|null}
 * - updateIfUnchanged({connectionId,expected,updates}) performs one atomic
 *   compare-and-swap update and returns true only when the expected version and
 *   ciphertext/IV values still match.
 *
 * Rows must include connection_id, user_id, provider_id, encryption_key_version
 * and the four token ciphertext/IV fields. Plaintext is never passed to the store.
 */
export async function rotateIntegrationCredentialKeys({
  store,
  activeKeyBase64,
  activeKeyVersion,
  keyring,
  batchSize=50,
  cryptoApi=globalThis.crypto
}) {
  if(!store||typeof store.listBatch!=="function"||typeof store.updateIfUnchanged!=="function") {
    throw new TypeError("Credential rotation requires listBatch() and updateIfUnchanged() storage methods.");
  }
  requiredString(activeKeyBase64,"the active encryption key");
  requiredString(activeKeyVersion,"the active key version");
  if(!keyring||typeof keyring!=="object"||Array.isArray(keyring)) {
    throw new TypeError("Credential rotation requires a keyring indexed by key version.");
  }
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>500) {
    throw new RangeError("Credential rotation batch size must be between 1 and 500.");
  }

  const stats={scanned:0,rotated:0,alreadyCurrent:0,conflicts:0};
  let afterConnectionId=null;
  const seenCursors=new Set();

  while(true) {
    const page=await store.listBatch({afterConnectionId,limit:batchSize,targetKeyVersion:activeKeyVersion});
    if(!page||!Array.isArray(page.rows)) throw new Error("Credential rotation storage returned an invalid batch.");
    if(page.rows.length>batchSize) throw new Error("Credential rotation storage exceeded the requested batch size.");

    for(const row of page.rows) {
      stats.scanned++;
      const connectionId=requiredString(row.connection_id,"connection ID");
      const userId=requiredString(row.user_id,"user ID");
      const providerId=requiredString(row.provider_id,"provider ID");
      const oldVersion=requiredString(row.encryption_key_version,"stored key version");
      if(oldVersion===activeKeyVersion) {
        stats.alreadyCurrent++;
        continue;
      }
      const oldKeyBase64=keyring[oldVersion];
      requiredString(oldKeyBase64,"a key for stored version "+oldVersion);

      const updates={encryption_key_version:activeKeyVersion};
      for(const field of TOKEN_FIELDS) {
        const ciphertext=row[field.ciphertext],iv=row[field.iv];
        if(ciphertext==null&&iv==null) {
          updates[field.ciphertext]=null;
          updates[field.iv]=null;
          continue;
        }
        if(typeof ciphertext!=="string"||typeof iv!=="string") {
          throw new Error("Credential rotation found an incomplete "+field.kind+" token pair.");
        }
        const plaintext=await decryptCredential({
          ciphertext,iv,keyBase64:oldKeyBase64,keyVersion:oldVersion,
          userId,connectionId,providerId,tokenKind:field.kind,cryptoApi
        });
        const encrypted=await encryptCredential({
          plaintext,keyBase64:activeKeyBase64,keyVersion:activeKeyVersion,
          userId,connectionId,providerId,tokenKind:field.kind,cryptoApi
        });
        updates[field.ciphertext]=encrypted.ciphertext;
        updates[field.iv]=encrypted.iv;
      }

      const expected={
        encryption_key_version:oldVersion,
        access_token_ciphertext:row.access_token_ciphertext??null,
        access_token_iv:row.access_token_iv??null,
        refresh_token_ciphertext:row.refresh_token_ciphertext??null,
        refresh_token_iv:row.refresh_token_iv??null
      };
      const changed=await store.updateIfUnchanged({connectionId,expected,updates});
      if(changed===true) stats.rotated++;
      else if(changed===false) stats.conflicts++;
      else throw new Error("Credential rotation storage must return a boolean compare-and-swap result.");
    }

    const next=page.nextCursor??null;
    if(next===null) break;
    if(typeof next!=="string"||!next||seenCursors.has(next)) {
      throw new Error("Credential rotation storage returned an invalid or repeated cursor.");
    }
    seenCursors.add(next);
    afterConnectionId=next;
  }
  return Object.freeze(stats);
}

[executed on device: DESKTOP-UANQ3JH (62d89306-3d35-4567-96f8-aecc1dbafc8a)]