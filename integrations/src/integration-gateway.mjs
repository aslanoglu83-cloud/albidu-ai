import {assertSafeToolInvocation} from "./permission-policy.mjs";

const TOOL_PERMISSIONS=Object.freeze({
 "google-workspace":{get_profile:"profile.read",search_gmail:"gmail.read",get_gmail_message:"gmail.read","list_drive_files":"drive.files.read","list_calendar_events":"calendar.read"},
 slack:{auth_test:"workspace.read",list_channels:"channels.read",read_channel_history:"messages.read"},
 github:{list_public_repositories:"repo.read.public",get_repository:"repo.read.public",list_repository_contents:"repo.read.public",get_repository_file:"repo.read.public",list_issues:"repo.read.public",list_pull_requests:"repo.read.public",list_workflow_runs:"actions.read.public"},
 supabase:{list_projects:"projects.read",get_project:"projects.read"},
 cloudflare:{list_accounts:"accounts.read",list_workers:"workers.read"},
 dropbox:{get_current_account:"account.read",list_folder:"files.metadata.read"},
 firecrawl:{scrape_page:"scrape.read"},
 pubmed:{search_literature:"literature.search",fetch_record:"literature.fetch"}
});
const PUBLIC_PROVIDERS=new Set(["pubmed"]);
const HIGH_RISK=new Set(["database.rows.write","database.migrations.apply","repo.contents.write","pull_requests.write","workers.deploy","workers.settings.write","dns.write","files.content.write","sharing.create","messages.write","calendar.events.write","webhooks.manage","workflows.run"]);
const MAX_INPUT_BYTES=12*1024;
const FORBIDDEN_INPUT_KEYS=new Set(["__proto__","prototype","constructor"]);

export function validateIntegrationInput(input,{maxBytes=MAX_INPUT_BYTES,maxDepth=8,maxArrayItems=100,maxObjectKeys=100}={}) {
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype) throw new Error("Integration input must be a plain JSON object.");
 let encoded;
 try{encoded=JSON.stringify(input);}catch{throw new Error("Integration input must be valid JSON.");}
 if(typeof encoded!=="string"||new TextEncoder().encode(encoded).byteLength>maxBytes) throw new Error("Integration input exceeds the configured size limit.");
 function walk(value,depth,path) {
  if(depth>maxDepth) throw new Error("Integration input nesting exceeds the configured limit.");
  if(Array.isArray(value)) {
   if(value.length>maxArrayItems) throw new Error("Integration input array exceeds the configured limit.");
   value.forEach((item,index)=>walk(item,depth+1,path+"["+index+"]"));
   return;
  }
  if(value&&typeof value==="object") {
   if(Object.getPrototypeOf(value)!==Object.prototype) throw new Error("Integration input contains a non-JSON object.");
   const keys=Object.keys(value);
   if(keys.length>maxObjectKeys) throw new Error("Integration input object contains too many fields.");
   for(const key of keys) {
    if(FORBIDDEN_INPUT_KEYS.has(key)) throw new Error("Integration input contains a forbidden property.");
    walk(value[key],depth+1,path+"."+key);
   }
   return;
  }
  if(typeof value==="number"&&!Number.isFinite(value)) throw new Error("Integration input contains a non-finite number.");
  if(value===undefined||typeof value==="function"||typeof value==="symbol"||typeof value==="bigint") throw new Error("Integration input contains a non-JSON value.");
 }
 walk(input,0,"input");
 return {bytes:new TextEncoder().encode(encoded).byteLength};
}

export function requiredPermission(providerId,toolName) {
 const permission=TOOL_PERMISSIONS[providerId]?.[toolName];
 if(!permission) throw new Error("Integration tool is not in the approved capability map.");
 return permission;
}

export function createIntegrationGateway({
 registry,loadConnection,loadCredential,decryptCredential,recordAudit,refreshCredential=null,
 verifyConfirmation=async()=>false,rateLimit=async()=>true,now=()=>Date.now()
}) {
 for(const [name,fn] of Object.entries({loadConnection,loadCredential,decryptCredential,recordAudit})) {
  if(typeof fn!=="function") throw new TypeError("Integration gateway requires "+name+"().");
 }
 if(!registry||typeof registry.invoke!=="function") throw new TypeError("Integration adapter registry is required.");
 return {
  async invoke({userId,connectionId,providerId,toolName,input={},confirmationToken=null}) {
   if(typeof userId!=="string"||!userId) throw new Error("Authenticated user is required.");
   const permission=requiredPermission(providerId,toolName);
   const requestId=crypto.randomUUID();
   const startedAt=now();
   let outcome="denied";
   let adapterInvoked=false;
   let inputBytes=0;
   try {
    const validated=validateIntegrationInput(input);
    inputBytes=validated.bytes;
    if(!(await rateLimit({userId,providerId,toolName,scope:"user"}))) throw new Error("Integration user rate limit exceeded.");
    if(!(await rateLimit({userId,providerId,toolName,scope:"tool"}))) throw new Error("Integration tool rate limit exceeded.");
    let connection=null,credentials={},grantedPermissions=[];
    if(!PUBLIC_PROVIDERS.has(providerId)) {
     if(typeof connectionId!=="string"||!connectionId) throw new Error("A user-owned integration connection is required.");
     connection=await loadConnection({userId,connectionId});
     if(!connection||connection.user_id!==userId||connection.id!==connectionId) throw new Error("Integration connection not found for this user.");
     if(connection.provider_id!==providerId||connection.status!=="connected") throw new Error("Integration connection is not active for this provider.");
     grantedPermissions=Array.isArray(connection.granted_permissions)?connection.granted_permissions:[];
     let row=await loadCredential({connectionId,userId});
     if(!row) throw new Error("Integration credentials are unavailable.");
     if(row.token_expires_at&&new Date(row.token_expires_at).getTime()<=now()) {
      if(typeof refreshCredential!=="function") throw new Error("Integration access token expired; reconnect is required.");
      row=await refreshCredential({row,userId,connectionId,providerId});
      if(!row||!row.access_token_ciphertext||!row.access_token_iv) throw new Error("Integration token refresh did not return a valid credential.");
     }
     const tokenKind=providerId==="firecrawl"?"api_key":"access";
     const token=await decryptCredential({
      ciphertext:row.access_token_ciphertext,iv:row.access_token_iv,
      keyVersion:row.encryption_key_version,userId,connectionId,providerId,tokenKind
     });
     if(providerId==="firecrawl") credentials.apiKey=token;
     else credentials.accessToken=token;
    } else {
     grantedPermissions=[permission];
    }
    let approvedHighRisk=[];
    if(HIGH_RISK.has(permission)) {
     const valid=await verifyConfirmation({confirmationToken,userId,connectionId,providerId,toolName,permission,requestId});
     if(valid!==true) throw new Error("Explicit user confirmation is required for this high-risk action.");
     approvedHighRisk=[permission];
    }
    assertSafeToolInvocation({tool:toolName,permission,grantedPermissions,approvedHighRisk});
    adapterInvoked=true;
    const result=await registry.invoke({
     integrationId:providerId,toolName,permission,input,
     context:{userId,connectionId,grantedPermissions,approvedHighRisk,credentials}
    });
    outcome="success";
    return result;
   } catch(error) {
    outcome=adapterInvoked?"failure":"denied";
    throw error;
   } finally {
    await recordAudit({
     userId,connectionId:connectionId||null,providerId,action:toolName,permission,outcome,requestId,
     safe_metadata:{input_bytes:inputBytes,duration_ms:Math.max(0,now()-startedAt),adapter_invoked:adapterInvoked}
    });
   }
  }
 };
}
