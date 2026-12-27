import {assertSafeToolInvocation} from "./permission-policy.mjs";

const TOOL_PERMISSIONS=Object.freeze({
 "google-workspace":{get_profile:"profile.read",search_gmail:"gmail.read",get_gmail_message:"gmail.read","list_drive_files":"drive.files.read","list_calendar_events":"calendar.read"},
 slack:{auth_test:"workspace.read",list_channels:"channels.read",read_channel_history:"messages.read"},
 github:{get_repository:"repo.read.public",list_issues:"repo.read.public",list_pull_requests:"repo.read.public",list_workflow_runs:"actions.read.public"},
 supabase:{list_projects:"projects.read",get_project:"projects.read"},
 cloudflare:{list_accounts:"accounts.read",list_workers:"workers.read"},
 dropbox:{get_current_account:"account.read",list_folder:"files.metadata.read"},
 firecrawl:{scrape_page:"scrape.read"},
 pubmed:{search_literature:"literature.search",fetch_record:"literature.fetch"}
});
const PUBLIC_PROVIDERS=new Set(["pubmed"]);
const HIGH_RISK=new Set(["database.rows.write","database.migrations.apply","repo.contents.write","pull_requests.write","workers.deploy","workers.settings.write","dns.write","files.content.write","sharing.create","messages.write","calendar.events.write","webhooks.manage","workflows.run"]);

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
   let outcome="denied";
   let adapterInvoked=false;
   try {
    if(!(await rateLimit({userId,providerId,toolName}))) throw new Error("Integration rate limit exceeded.");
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
     const keyVersion=row.encryption_key_version;
     const tokenKind=providerId==="firecrawl"?"api_key":"access";
     const token=await decryptCredential({
      ciphertext:row.access_token_ciphertext,iv:row.access_token_iv,
      keyVersion,userId,connectionId,providerId,tokenKind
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
    await recordAudit({userId,connectionId:connectionId||null,providerId,action:toolName,permission,outcome,requestId});
   }
  }
 };
}
