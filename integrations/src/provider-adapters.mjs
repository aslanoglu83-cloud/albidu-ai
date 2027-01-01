// Read-only provider adapters. Credentials are injected server-side and never persisted here.
// All network calls use fixed provider origins and an injected fetch for testability.
const DEFAULT_TIMEOUT_MS = 12000;
const DEFAULT_MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_CONFIGURED_RESPONSE_BYTES = 5 * 1024 * 1024;
const GITHUB_USER_AGENT = "AlBiDuAI/1.0";
function requireToken(context, provider) {
  const token = context?.credentials?.accessToken;
  if (typeof token !== "string" || token.length < 8) throw new Error(provider + " connection is not authorized.");
  return token;
}
function safeLimit(value, fallback=20, max=100) {
  const n = Number(value ?? fallback);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new Error("Invalid result limit.");
  return n;
}
function safeGitHubPath(value,{required=false}={}) {
 const path=typeof value==="string"?value:"";
 if((required&&!path)||path.length>1024||path.startsWith("/")||path.includes("\\\\")||
   /[\\u0000-\\u001f\\u007f]/.test(path)||path.split("/").some(part=>part===".."||part===".")) {
  throw new Error("Invalid GitHub repository path.");
 }
 return path;
}
function safeGitHubRef(value) {
 if(value==null||value==="") return "";
 if(typeof value!=="string"||value.length>128||/[\\u0000-\\u001f\\u007f]/.test(value)) throw new Error("Invalid GitHub ref.");
 return value;
}
function safeResponseLimit(value) {
  const n = Number(value ?? DEFAULT_MAX_RESPONSE_BYTES);
  if (!Number.isSafeInteger(n) || n < 1024 || n > MAX_CONFIGURED_RESPONSE_BYTES) throw new Error("Invalid provider response size limit.");
  return n;
}
async function readBoundedResponse(response, maxBytes) {
  const declaredLength = response.headers?.get?.("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
    try { await response.body?.cancel?.(); } catch {}
    throw new Error("Provider response exceeded the configured size limit.");
  }
  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader(), chunks = [];
    let total = 0;
    try {
      while (true) {
        const {done,value}=await reader.read();
        if(done) break;
        total += value.byteLength;
        if(total > maxBytes) {
          try { await reader.cancel(); } catch {}
          throw new Error("Provider response exceeded the configured size limit.");
        }
        chunks.push(value);
      }
    } finally { try { reader.releaseLock(); } catch {} }
    const bytes=new Uint8Array(total); let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch{throw new Error("Provider response was not valid UTF-8.");}
  }
  const text=await response.text();
  if(new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("Provider response exceeded the configured size limit.");
  return text;
}
function parseProviderJson(text, {providerId="unknown",status=0,contentType=""}={}) {
  if(!text) return {};
  try {
    const value=JSON.parse(text);
    if(!value || (typeof value!=="object")) throw new Error("invalid shape");
    return value;
  } catch {
    const trimmed=String(text).trimStart();
    const bodyKind=/^</.test(trimmed) ? "html_or_xml" :
      /^[{[]/.test(trimmed) ? "malformed_json" :
      trimmed.length ? "plain_text_or_other" : "empty";
    console.error("INTEGRATION_PROVIDER_INVALID_JSON", providerId,
      Number.isInteger(status)?status:0,
      String(contentType).slice(0,100),
      new TextEncoder().encode(text).byteLength,
      bodyKind);
    throw new Error("Provider returned an invalid JSON response.");
  }
}
function makeAdapter({id,fetchImpl=globalThis.fetch,timeoutMs=DEFAULT_TIMEOUT_MS,maxResponseBytes=DEFAULT_MAX_RESPONSE_BYTES,health,discoverTools,invoke}) {
  if(typeof fetchImpl!=="function") throw new Error("Fetch implementation unavailable.");
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000) throw new Error("Invalid provider timeout.");
  const responseLimit=safeResponseLimit(maxResponseBytes);
  const request=async(url,init={})=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetchImpl(url,{...init,redirect:"manual",signal:controller.signal});
      const text=await readBoundedResponse(response,responseLimit);
      const contentType=response.headers?.get?.("content-type")||"";
      if(!response.ok){
        let providerCode="unknown";
        try {
          const errorPayload=JSON.parse(text);
          if(errorPayload&&typeof errorPayload==="object"&&!Array.isArray(errorPayload)){
            const rawCode=errorPayload.code||errorPayload.error;
            if(typeof rawCode==="string"&&/^[A-Za-z0-9_.-]{1,48}$/.test(rawCode)) providerCode=rawCode;
          }
        } catch {}
        console.warn("INTEGRATION_PROVIDER_HTTP_ERROR",id,response.status,
          contentType.slice(0,100),providerCode);
        const error=new Error(id+" provider returned HTTP "+response.status);
        error.status=response.status;
        error.retryAfter=response.headers?.get?.("retry-after")||null;
        throw error;
      }
      return parseProviderJson(text,{providerId:id,status:response.status,contentType});
    }finally{clearTimeout(timer);}
  };
  return {id,health:()=>health(request),discoverTools:()=>discoverTools(),invoke:({toolName,input={},context})=>invoke({toolName,input,context,request})};
}

export function createGitHubAdapter(options={}) {
 return makeAdapter({id:"github",...options,
  health:async request=>{await request("https://api.github.com/rate_limit",{headers:{"Accept":"application/vnd.github+json","User-Agent":GITHUB_USER_AGENT}});return {ok:false,connected:false,reason:"authorization_required"};},
  discoverTools:async()=>["list_public_repositories","get_repository","list_repository_contents","get_repository_file","list_issues","list_pull_requests","list_workflow_runs"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"GitHub");
   const headers={"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":GITHUB_USER_AGENT};
   if(toolName==="list_public_repositories") {
    let login=String(input.username||"").trim();
    if(!login) {
     const profile=await request("https://api.github.com/user",{headers});
     login=String(profile?.login||"");
    }
    if(!/^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/.test(login)) throw new Error("Invalid GitHub username.");
    return request("https://api.github.com/users/"+encodeURIComponent(login)+"/repos?visibility=public&type=owner&sort=updated&per_page="+safeLimit(input.limit,20,100),{headers});
   }
   const owner=String(input.owner||""), repo=String(input.repo||"");
   if(!/^[A-Za-z0-9_.-]{1,100}$/.test(owner)||! /^[A-Za-z0-9_.-]{1,100}$/.test(repo)) throw new Error("Invalid GitHub repository identifier.");
   const root="https://api.github.com/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(repo);
   if(toolName==="get_repository") return request(root,{headers});
   if(toolName==="list_repository_contents"||toolName==="get_repository_file") {
    const path=safeGitHubPath(input.path,{required:toolName==="get_repository_file"});
    const ref=safeGitHubRef(input.ref);
    const endpoint=root+"/contents"+(path?"/"+path.split("/").map(encodeURIComponent).join("/"):"");
    return request(endpoint+(ref?"?ref="+encodeURIComponent(ref):""),{headers});
   }
   if(toolName==="list_issues") return request(root+"/issues?state="+encodeURIComponent(input.state||"open")+"&per_page="+safeLimit(input.limit),{headers});
   if(toolName==="list_pull_requests") return request(root+"/pulls?state="+encodeURIComponent(input.state||"open")+"&per_page="+safeLimit(input.limit),{headers});
   if(toolName==="list_workflow_runs") return request(root+"/actions/runs?per_page="+safeLimit(input.limit),{headers});
   throw new Error("Unsupported GitHub tool.");
  }
 });
}

export function createGoogleWorkspaceAdapter(options={}) {
 return makeAdapter({id:"google-workspace",...options,
  health:async request=>({ok:true,authorizationRequired:true}),
  discoverTools:async()=>["get_profile","search_gmail","get_gmail_message","list_drive_files","list_calendar_events"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"Google Workspace"), headers={Authorization:"Bearer "+token};
   if(toolName==="get_profile") return request("https://www.googleapis.com/oauth2/v3/userinfo",{headers});
   if(toolName==="search_gmail") { const q=String(input.query||"").trim(); if(!q||q.length>300) throw new Error("A Gmail search query (1–300 characters) is required."); return request("https://gmail.googleapis.com/gmail/v1/users/me/messages?q="+encodeURIComponent(q)+"&maxResults="+safeLimit(input.limit,20,100),{headers}); }
   if(toolName==="get_gmail_message") { const id=String(input.messageId||""); if(!/^[A-Za-z0-9_-]{5,200}$/.test(id)) throw new Error("Invalid Gmail message identifier."); return request("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+encodeURIComponent(id)+"?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date",{headers}); }
   if(toolName==="list_drive_files") return request("https://www.googleapis.com/drive/v3/files?pageSize="+safeLimit(input.limit,20,100)+"&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)",{headers});
   if(toolName==="list_calendar_events") { const timeMin=typeof input.timeMin==="string"&&input.timeMin.length<=40?input.timeMin:new Date().toISOString(); const parsed=Date.parse(timeMin); if(!Number.isFinite(parsed)) throw new Error("Invalid calendar timeMin."); return request("https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin="+encodeURIComponent(new Date(parsed).toISOString())+"&maxResults="+safeLimit(input.limit,20,100)+"&singleEvents=true&orderBy=startTime",{headers}); }
   throw new Error("Unsupported Google Workspace tool.");
  }
 });
}

export function createDropboxAdapter(options={}) {
 return makeAdapter({id:"dropbox",...options,
  health:async()=>({ok:false,connected:false,reason:"authorization_required"}),
  discoverTools:async()=>["get_current_account","list_folder"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"Dropbox"), headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
   if(toolName==="get_current_account") return request("https://api.dropboxapi.com/2/users/get_current_account",{method:"POST",headers});
   if(toolName==="list_folder") {
    const path=typeof input.path==="string"?input.path:"";
    if(path.length>1000||path.includes("\\0")) throw new Error("Invalid Dropbox path.");
    return request("https://api.dropboxapi.com/2/files/list_folder",{method:"POST",headers,body:JSON.stringify({path,recursive:false,limit:safeLimit(input.limit,100,2000)})});
   }
   throw new Error("Unsupported Dropbox tool.");
  }
 });
}

export function createCloudflareAdapter(options={}) {
 return makeAdapter({id:"cloudflare",...options,
  health:async()=>({ok:false,connected:false,reason:"credentials_required"}),
  discoverTools:async()=>["list_accounts","list_workers"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"Cloudflare"), headers={Authorization:"Bearer "+token};
   if(toolName==="list_accounts") return request("https://api.cloudflare.com/client/v4/accounts?per_page="+safeLimit(input.limit,20,50),{headers});
   if(toolName==="list_workers") {
    const account=String(input.accountId||"");
    if(!/^[a-f0-9]{32}$/.test(account)) throw new Error("Invalid Cloudflare account identifier.");
    return request("https://api.cloudflare.com/client/v4/accounts/"+account+"/workers/scripts",{headers});
   }
   throw new Error("Unsupported Cloudflare tool.");
  }
 });
}

export function createFirecrawlAdapter() {
 return {
  id:"firecrawl",
  health:async()=>({ok:false,connected:false,reason:"disabled_pending_ssrf_security_validation"}),
  discoverTools:async()=>[],
  invoke:async()=>{throw new Error("Firecrawl scraping is disabled until provider-side DNS, redirect and private-network SSRF protections are independently verified.");}
 };
}


export function createSlackAdapter(options={}) {
 return makeAdapter({id:"slack",...options,
  health:async()=>({ok:true,authorizationRequired:true}),
  discoverTools:async()=>["auth_test","list_channels","read_channel_history"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"Slack"), headers={Authorization:"Bearer "+token};
   if(toolName==="auth_test") return request("https://slack.com/api/auth.test",{headers});
   if(toolName==="list_channels") return request("https://slack.com/api/conversations.list?limit="+safeLimit(input.limit,100,200),{headers});
   if(toolName==="read_channel_history") {
    const channel=String(input.channelId||"");
    if(!/^[A-Z0-9]{8,32}$/.test(channel)) throw new Error("Invalid Slack channel identifier.");
    return request("https://slack.com/api/conversations.history?channel="+encodeURIComponent(channel)+"&limit="+safeLimit(input.limit,20,100),{headers});
   }
   throw new Error("Unsupported Slack tool.");
  }
 });
}

export function createSupabaseAdapter(options={}) {
 return makeAdapter({id:"supabase",...options,
  health:async()=>({ok:true,authorizationRequired:true}),
  discoverTools:async()=>["list_projects","get_project"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"Supabase"), headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
   if(toolName==="list_projects") return request("https://api.supabase.com/v1/projects",{headers});
   if(toolName==="get_project") {
    const project=String(input.projectRef||"");
    if(!/^[a-z0-9]{20}$/.test(project)) throw new Error("Invalid Supabase project reference.");
    return request("https://api.supabase.com/v1/projects/"+project,{headers});
   }
   throw new Error("Unsupported Supabase tool. Database writes and SQL execution are not enabled in this adapter.");
  }
 });
}

export function createPubMedAdapter(options={}) {
 return makeAdapter({id:"pubmed",...options,
  health:async request=>{await request("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/einfo.fcgi?db=pubmed&retmode=json");return {ok:true};},
  discoverTools:async()=>["search_literature","fetch_record"],
  invoke:async({toolName,input,request})=>{
   if(toolName==="search_literature") {
    const term=String(input.term||"").trim();
    if(!term||term.length>400) throw new Error("A PubMed search term (1–400 characters) is required.");
    const url="https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax="+safeLimit(input.limit,10,50)+"&term="+encodeURIComponent(term);
    return request(url,{headers:{"Accept":"application/json"}});
   }
   if(toolName==="fetch_record") {
    const ids=Array.isArray(input.ids)?input.ids.map(String):[];
    if(!ids.length||ids.length>20||ids.some(id=>!/^[0-9]{1,12}$/.test(id))) throw new Error("Provide 1–20 valid PubMed IDs.");
    return request("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id="+ids.join(","),{headers:{"Accept":"application/json"}});
   }
   throw new Error("Unsupported PubMed tool.");
  }
 });
}
