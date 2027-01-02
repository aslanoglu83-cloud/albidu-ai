import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createGitHubAdapter,createGoogleWorkspaceAdapter,createDropboxAdapter,createCloudflareAdapter,createFirecrawlAdapter,createPubMedAdapter,createSlackAdapter,createSupabaseAdapter} from "../src/provider-adapters.mjs";
function mockFetch(handler){const calls=[];return {calls,fetch:async(url,init={})=>{assert.equal(init.redirect,"manual","Provider requests must not follow redirects automatically.");calls.push({url:String(url),init});return handler(String(url),init);}};}
const ok=(body={ok:true})=>({ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(body)});
const ctx={userId:"u1",credentials:{accessToken:"token-12345678",apiKey:"firecrawl-key-123"}};
const integrationUi=readFileSync(new URL("../ui.js",import.meta.url),"utf8");
assert.ok(integrationUi.includes('api("integrations.invoke"'));
assert.match(integrationUi,/toolName:\s*"list_public_repositories"/);
assert.ok(integrationUi.includes("SSRF, DNS ve yönlendirme güvenlik kontrolleri"));
assert.ok(integrationUi.includes("dış ağ çağrıları ve araç çalıştırma kapalı"));
assert.ok(integrationUi.includes("dosya içeriği okuma, yükleme ve paylaşım kapalı"));
{
 const m=mockFetch(async url=>url==="https://api.github.com/user"
  ? ok({login:"openai"})
  : ({ok:true,status:200,headers:{get:()=> "application/json"},text:async()=>JSON.stringify([{id:1,name:"public-repo",private:false}])}));
 const a=createGitHubAdapter({fetchImpl:m.fetch});
 const repos=await a.invoke({toolName:"list_public_repositories",input:{limit:5},context:ctx});
 assert.ok(Array.isArray(repos),"GitHub repository arrays must be accepted as valid JSON.");
 assert.equal(repos[0].private,false);
}
{
 const a=createGitHubAdapter({fetchImpl:async()=>({
  ok:false,status:403,
  headers:{get:(name)=>name.toLowerCase()==="content-type"?"text/html":null},
  text:async()=>"<html>rate limited</html>"
 })});
 await assert.rejects(
  ()=>a.invoke({toolName:"list_public_repositories",input:{username:"openai",limit:5},context:ctx}),
  /HTTP 403/,
  "Non-JSON HTTP errors should preserve the provider status instead of being mislabeled as invalid JSON."
);
}
{
 const m=mockFetch(async url=>url==="https://api.github.com/user"?ok({login:"openai"}):ok({url}));
 const a=createGitHubAdapter({fetchImpl:m.fetch});
 assert.ok((await a.discoverTools()).includes("list_public_repositories"));
 const repos=await a.invoke({toolName:"list_public_repositories",input:{limit:10},context:ctx});
 assert.equal(repos.url,"https://api.github.com/users/openai/repos?visibility=public&type=owner&sort=updated&per_page=10");
 assert.equal(m.calls[0].url,"https://api.github.com/user");
 assert.equal(m.calls[0].init.headers["User-Agent"],"AlBiDuAI/1.0");
 assert.equal(m.calls[1].init.headers.Authorization,"Bearer token-12345678");
 assert.equal(m.calls[1].init.headers["User-Agent"],"AlBiDuAI/1.0");
 const r=await a.invoke({toolName:"get_repository",input:{owner:"openai",repo:"openai"},context:ctx});
 assert.equal(r.url,"https://api.github.com/repos/openai/openai");
 assert.equal(m.calls[2].init.headers.Authorization,"Bearer token-12345678");
 const before=m.calls.length;
 await assert.rejects(()=>a.invoke({toolName:"list_public_repositories",input:{username:"../../bad"},context:ctx}),/Invalid GitHub username/);
 assert.equal(m.calls.length,before,"Invalid usernames must be rejected before any provider request.");
 await assert.rejects(()=>a.invoke({toolName:"delete_repository",input:{owner:"a",repo:"b"},context:ctx}));
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createGoogleWorkspaceAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_drive_files",input:{limit:10},context:ctx});
 await a.invoke({toolName:"search_gmail",input:{query:"from:example@example.com",limit:5},context:ctx});
 assert.match(m.calls[1].url,/gmail\.googleapis\.com/);
 assert.match(m.calls[0].url,/drive\/v3\/files/);
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createDropboxAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_folder",input:{path:"/Docs"},context:ctx});
 assert.equal(m.calls[0].init.method,"POST");
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createCloudflareAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_workers",input:{accountId:"a".repeat(32)},context:ctx});
 await assert.rejects(()=>a.invoke({toolName:"list_workers",input:{accountId:"../../bad"},context:ctx}));
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createFirecrawlAdapter({fetchImpl:m.fetch});
 assert.equal((await a.health()).connected,false);
 assert.deepEqual(await a.discoverTools(),[]);
 await assert.rejects(()=>a.invoke({toolName:"scrape_page",input:{url:"https://example.com"},context:ctx}),/disabled until provider-side DNS/);
 assert.equal(m.calls.length,0,"Firecrawl must not make outbound requests before SSRF assurance.");
}
{
 const m=mockFetch(async url=>ok({esearchresult:{idlist:["123"]}}));
 const a=createPubMedAdapter({fetchImpl:m.fetch});
 const r=await a.invoke({toolName:"search_literature",input:{term:"heart failure",limit:5},context:{userId:"u1"}});
 assert.equal(r.esearchresult.idlist[0],"123");
 await assert.rejects(()=>a.invoke({toolName:"fetch_record",input:{ids:["x"]},context:{userId:"u1"}}));
}

{
 const m=mockFetch(async url=>ok({url,ok:true}));
 const a=createSlackAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_channels",input:{limit:20},context:ctx});
 assert.match(m.calls[0].url,/conversations\.list/);
 await assert.rejects(()=>a.invoke({toolName:"read_channel_history",input:{channelId:"bad"},context:ctx}));
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createSupabaseAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_projects",input:{},context:ctx});
 assert.equal(m.calls[0].url,"https://api.supabase.com/v1/projects");
 await assert.rejects(()=>a.invoke({toolName:"get_project",input:{projectRef:"bad"},context:ctx}));
 await assert.rejects(()=>a.invoke({toolName:"execute_sql",input:{sql:"drop table users"},context:ctx}));
}


{
 let cancelled=false;
 const a=createPubMedAdapter({fetchImpl:async()=>({
  ok:true,status:200,
  headers:{get:(name)=>name.toLowerCase()==="content-length"?"2048":null},
  body:{cancel:async()=>{cancelled=true;}},
  text:async()=>"x".repeat(2048)
 }),maxResponseBytes:1024});
 await assert.rejects(()=>a.invoke({toolName:"search_literature",input:{term:"content length guard"},context:{userId:"u1"}}),/size limit/);
 assert.equal(cancelled,true,"Oversized declared Content-Length must cancel before reading the response body.");
}
{
 const oversized = "x".repeat(2048);
 const response = {
  ok:true,status:200,
  headers:{get:(name)=>name.toLowerCase()==="content-length"?String(oversized.length):null},
  body:new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode(oversized));controller.close();}}),
  text:async()=>oversized
 };
 const a=createPubMedAdapter({fetchImpl:async()=>response,maxResponseBytes:1024});
 await assert.rejects(()=>a.invoke({toolName:"search_literature",input:{term:"bounded response"},context:{userId:"u1"}}),/size limit/);
}
{
 const a=createPubMedAdapter({fetchImpl:async()=>({
  ok:true,status:200,headers:{get:()=>null},
  body:new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode("{not-json}"));controller.close();}}),
  text:async()=>"{not-json}"
 })});
 await assert.rejects(()=>a.invoke({toolName:"search_literature",input:{term:"invalid json"},context:{userId:"u1"}}),/invalid JSON/);
}
{
 const a=createPubMedAdapter({fetchImpl:async()=>ok({ok:true}),maxResponseBytes:1024});
  assert.throws(()=>createPubMedAdapter({fetchImpl:async()=>ok({}),maxResponseBytes:512}),/size limit/);
}

console.log("Provider adapter tests passed.");
