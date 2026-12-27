// Read-only provider adapters. Credentials are injected server-side and never persisted here.
// All network calls use fixed provider origins and an injected fetch for testability.
const DEFAULT_TIMEOUT_MS = 12000;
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
function makeAdapter({id, fetchImpl=globalThis.fetch, timeoutMs=DEFAULT_TIMEOUT_MS, health, discoverTools, invoke}) {
  if (typeof fetchImpl !== "function") throw new Error("Fetch implementation unavailable.");
  const request = async (url, init={}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {...init, signal: controller.signal});
      const text = await response.text();
      let data;
      try { data = text ? JSON.parse(text) : {}; } catch { data = {raw:text.slice(0,12000)}; }
      if (!response.ok) {
        const error = new Error(id + " provider returned HTTP " + response.status);
        error.status = response.status;
        error.retryAfter = response.headers?.get?.("retry-after") || null;
        throw error;
      }
      return data;
    } finally { clearTimeout(timer); }
  };
  return {id, health:()=>health(request), discoverTools:()=>discoverTools(), invoke:({toolName,input={},context})=>invoke({toolName,input,context,request})};
}

export function createGitHubAdapter(options={}) {
 return makeAdapter({id:"github",...options,
  health:async request=>{await request("https://api.github.com/rate_limit",{headers:{"Accept":"application/vnd.github+json"}});return {ok:false,connected:false,reason:"authorization_required"};},
  discoverTools:async()=>["get_repository","list_issues","list_pull_requests","list_workflow_runs"],
  invoke:async({toolName,input,context,request})=>{
   const token=requireToken(context,"GitHub");
   const headers={"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28"};
   const owner=String(input.owner||""), repo=String(input.repo||"");
   if(!/^[A-Za-z0-9_.-]{1,100}$/.test(owner)||! /^[A-Za-z0-9_.-]{1,100}$/.test(repo)) throw new Error("Invalid GitHub repository identifier.");
   const root="https://api.github.com/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(repo);
   if(toolName==="get_repository") return request(root,{headers});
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
   if(toolName==="list_calendar_events") return request("https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults="+safeLimit(input.limit,20,100)+"&singleEvents=true&orderBy=startTime",{headers});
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

export function createFirecrawlAdapter(options={}) {
 return makeAdapter({id:"firecrawl",...options,
  health:async()=>({ok:true,credentialCheck:"deferred-until-authorized-call"}),
  discoverTools:async()=>["scrape_page"],
  invoke:async({toolName,input,context,request})=>{
   if(toolName!=="scrape_page") throw new Error("Unsupported Firecrawl tool.");
   const key=context?.credentials?.apiKey;
   if(typeof key!=="string"||key.length<8) throw new Error("Firecrawl API key is not configured.");
   let target; try{target=new URL(input.url);}catch{throw new Error("Invalid URL.");}
   if(!["https:","http:"].includes(target.protocol)||target.username||target.password) throw new Error("Only public HTTP(S) URLs are supported.");
   const host=target.hostname.toLowerCase();
   if(host.includes(":")||host.startsWith("[")||/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(host)) throw new Error("IP literal targets are not allowed.");
   if(host==="localhost"||host.endsWith(".localhost")||host==="metadata.google.internal"||/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)||/^172\.(1[6-9]|2\d|3[01])\./.test(host)) throw new Error("Private or local network targets are not allowed.");
   return request("https://api.firecrawl.dev/v1/scrape",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({url:target.toString(),formats:["markdown"]})});
  }
 });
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
