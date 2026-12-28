import {rotateIntegrationCredentialKeys} from "../src/credential-rotation.mjs";

const STAGING_PROJECT_REF="zsjleevjjaruwtuavttq";
const STAGING_URL="https://zsjleevjjaruwtuavttq.supabase.co";
const env=process.env;
const url=(env.STAGING_SUPABASE_URL||"").replace(/\/$/,"");
const serviceKey=(env.STAGING_SUPABASE_SERVICE_ROLE_KEY||"").trim();
const activeKey=(env.INTEGRATION_ACTIVE_KEY_BASE64||"").trim();
const activeVersion=(env.INTEGRATION_ACTIVE_KEY_VERSION||"").trim();
const keyringRaw=(env.INTEGRATION_KEYRING_JSON||"").trim();
const apply=process.argv.includes("--apply");
if(url!==STAGING_URL) throw new Error("Rotation is restricted to the approved staging Supabase project.");
if(!serviceKey||!activeKey||!activeVersion||!keyringRaw) throw new Error("Staging service key, active key, active version and keyring JSON must be supplied through local environment variables.");
if(/[\r\n\t ]/.test(serviceKey)||/[\r\n\t ]/.test(activeKey)) throw new Error("A supplied secret contains whitespace/control characters.");
let keyring;
try { keyring=JSON.parse(keyringRaw); } catch { throw new Error("INTEGRATION_KEYRING_JSON must be valid JSON."); }
if(!keyring||typeof keyring!=="object"||Array.isArray(keyring)) throw new Error("Keyring must be a JSON object indexed by old key version.");
if(keyring[activeVersion] && keyring[activeVersion]!==activeKey) throw new Error("Active key conflicts with the keyring entry.");
keyring[activeVersion]=activeKey;
const headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json","Content-Type":"application/json"};
function endpoint(table,params) {
  const u=new URL(STAGING_URL+"/rest/v1/"+table);
  for(const [k,v] of Object.entries(params)) u.searchParams.set(k,v);
  return u;
}
async function request(table,params,init={}) {
  const response=await fetch(endpoint(table,params),{...init,headers:{...headers,...(init.headers||{})},signal:AbortSignal.timeout(15000)});
  const raw=await response.text();
  let data=null;
  try { data=raw?JSON.parse(raw):null; } catch { throw new Error("Staging database returned invalid JSON."); }
  if(!response.ok) throw new Error("Staging database operation failed (HTTP "+response.status+").");
  return data;
}
function byteaFilter(value) {
  return value==null?"is.null":"eq."+value;
}
const store={
  async listBatch({afterConnectionId,limit,targetKeyVersion}) {
    const params={
      select:"connection_id,encryption_key_version,access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,integration_connections!inner(user_id,provider_id)",
      encryption_key_version:"neq."+targetKeyVersion,
      order:"connection_id.asc",
      limit:String(limit)
    };
    if(afterConnectionId) params.connection_id="gt."+afterConnectionId;
    const rows=await request("integration_credentials",params);
    if(!Array.isArray(rows)) throw new Error("Credential listing returned an invalid response.");
    const mapped=rows.map(row=>{
      const owner=row.integration_connections;
      if(!owner||typeof owner.user_id!=="string"||typeof owner.provider_id!=="string") throw new Error("Credential owner/provider relation is missing.");
      return {...row,user_id:owner.user_id,provider_id:owner.provider_id};
    });
    return {rows:mapped,nextCursor:rows.length===limit?rows[rows.length-1].connection_id:null};
  },
  async updateIfUnchanged({connectionId,expected,updates}) {
    if(!apply) return true; // Dry-run performs full decrypt/re-encrypt validation but never writes.
    const params={
      connection_id:"eq."+connectionId,
      encryption_key_version:"eq."+expected.encryption_key_version,
      access_token_ciphertext:byteaFilter(expected.access_token_ciphertext),
      access_token_iv:byteaFilter(expected.access_token_iv),
      refresh_token_ciphertext:byteaFilter(expected.refresh_token_ciphertext),
      refresh_token_iv:byteaFilter(expected.refresh_token_iv),
      select:"connection_id"
    };
    const rows=await request("integration_credentials",params,{
      method:"PATCH",
      headers:{Prefer:"return=representation"},
      body:JSON.stringify({...updates,updated_at:new Date().toISOString()})
    });
    return Array.isArray(rows)&&rows.length===1;
  }
};
if(apply && env.STAGING_ROTATION_CONFIRM!=="YES") throw new Error("Real staging writes require STAGING_ROTATION_CONFIRM=YES as a separate explicit confirmation.");
const stats=await rotateIntegrationCredentialKeys({
  store,activeKeyBase64:activeKey,activeKeyVersion:activeVersion,keyring,batchSize:50
});
const label=apply?"STAGING ROTATION APPLIED":"DRY RUN ONLY — NO DATABASE WRITES";
console.log(label);
console.log(JSON.stringify({scanned:stats.scanned,wouldRotateOrRotated:stats.rotated,alreadyCurrent:stats.alreadyCurrent,compareAndSwapConflicts:stats.conflicts},null,2));
if(stats.conflicts) console.log("Some rows changed concurrently; rerun after reviewing conflicts.");
console.log("OAuth verifier rows are intentionally excluded; they expire within 15 minutes and must be allowed to expire before retiring their old key.");
