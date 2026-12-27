import assert from "node:assert/strict";
import {createGitHubAdapter,createGoogleWorkspaceAdapter,createDropboxAdapter,createCloudflareAdapter,createFirecrawlAdapter,createPubMedAdapter,createSlackAdapter,createSupabaseAdapter} from "../src/provider-adapters.mjs";
function mockFetch(handler){const calls=[];return {calls,fetch:async(url,init={})=>{calls.push({url:String(url),init});return handler(String(url),init);}};}
const ok=(body={ok:true})=>({ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(body)});
const ctx={userId:"u1",credentials:{accessToken:"token-12345678",apiKey:"firecrawl-key-123"}};
{
 const m=mockFetch(async url=>ok({url}));
 const a=createGitHubAdapter({fetchImpl:m.fetch});
 const r=await a.invoke({toolName:"get_repository",input:{owner:"openai",repo:"openai"},context:ctx});
 assert.equal(r.url,"https://api.github.com/repos/openai/openai");
 assert.equal(m.calls[0].init.headers.Authorization,"Bearer token-12345678");
 await assert.rejects(()=>a.invoke({toolName:"delete_repository",input:{owner:"a",repo:"b"},context:ctx}));
}
{
 const m=mockFetch(async url=>ok({url}));
 const a=createGoogleWorkspaceAdapter({fetchImpl:m.fetch});
 await a.invoke({toolName:"list_drive_files",input:{limit:10},context:ctx});\n await a.invoke({toolName:"search_gmail",input:{query:"from:example@example.com",limit:5},context:ctx});\n assert.match(m.calls[1].url,/gmail\.googleapis\.com/);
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
 await a.invoke({toolName:"scrape_page",input:{url:"https://example.com"},context:ctx});
 await assert.rejects(()=>a.invoke({toolName:"scrape_page",input:{url:"http://127.0.0.1"},context:ctx}));
 await assert.rejects(()=>a.invoke({toolName:"scrape_page",input:{url:"file:///etc/passwd"},context:ctx}));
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
\nconsole.log("Provider adapter tests passed.");
