import assert from "node:assert/strict";
import {createMcpTransport} from "../src/mcp-transport.mjs";
const manifest={
 version:"1",id:"research-tools",name:"Research Tools",endpoint:"https://mcp.example.org/api",
 tools:[{name:"search_records",description:"Search public records",inputSchema:{type:"object",properties:{query:{type:"string",maxLength:200}},required:["query"],additionalProperties:false}}]
};
assert.throws(()=>createMcpTransport({allowedHosts:["mcp.example.org"]}),/network-guarded fetch/);
const calls=[];
const fakeFetch=async(url,options)=>{
 calls.push({url,options});
 assert.equal(url,manifest.endpoint);
 assert.equal(options.redirect,"error");
 assert.equal(options.credentials,"omit");
 assert.equal(options.cache,"no-store");
 assert.equal(options.headers.accept,"application/json, text/event-stream");
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") return new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"Test MCP",version:"1"}}}),{status:200,headers:{"content-type":"application/json","mcp-session-id":"session-test"}});
 if(payload.method==="notifications/initialized") return new Response(null,{status:202,headers:{"mcp-session-id":"session-test"}});
 if(payload.method==="tools/list") return new Response(JSON.stringify({jsonrpc:"2.0",id:2,result:{tools:[{name:"search_records",description:"Search public records",inputSchema:manifest.tools[0].inputSchema},{name:"unapproved_tool",description:"No",inputSchema:{type:"object",properties:{},additionalProperties:false}}]}}),{status:200,headers:{"content-type":"application/json","mcp-session-id":"session-test"}});
 if(payload.method==="tools/call") {
  assert.equal(options.headers["mcp-session-id"],"session-test");
  return new Response(JSON.stringify({jsonrpc:"2.0",id:3,result:{content:[{type:"text",text:"ok"}]}}),{status:200,headers:{"content-type":"application/json","mcp-session-id":"session-test"}});
 }
 throw new Error("Unexpected MCP method.");
};
const transport=createMcpTransport({guardedFetch:fakeFetch,allowedHosts:["mcp.example.org"]});
const discovered=await transport.discover(manifest);
assert.equal(discovered.tools.length,1);
assert.equal(discovered.sessionId,"session-test");
const called=await transport.call({manifest,sessionId:discovered.sessionId,toolName:"search_records",args:{query:"test"}});
assert.equal(called.result.content[0].text,"ok");
assert.equal(calls.length,4);
await assert.rejects(()=>transport.call({manifest,sessionId:discovered.sessionId,toolName:"unapproved_tool",args:{}}),/not in the administrator-approved manifest/);
assert.equal(calls.length,4,"Unapproved tools must never trigger network requests.");
await assert.rejects(()=>transport.call({manifest,sessionId:discovered.sessionId,toolName:"search_records",args:{query:42}}),/must be a string/);
await assert.rejects(()=>transport.call({manifest,sessionId:discovered.sessionId,toolName:"search_records",args:{query:"ok",extra:"blocked"}}),/unsupported field/);
await assert.rejects(()=>transport.call({manifest,sessionId:discovered.sessionId,toolName:"search_records",args:{query:"x".repeat(201)}}),/invalid string length/);
assert.equal(calls.length,4,"Invalid tool arguments must be rejected before network requests.");

await assert.rejects(()=>transport.call({manifest,sessionId:"bad session value",toolName:"search_records",args:{query:"x"}}),/invalid session identifier/);
assert.equal(calls.length,4,"Invalid session identifiers must be rejected before network requests.");
const partialResponse=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:206,headers:{"content-type":"application/json"}})});
await assert.rejects(()=>partialResponse.discover(manifest),/request failed/);
const deceptiveContentType=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:200,headers:{"content-type":"application/jsonp"}})});
await assert.rejects(()=>deceptiveContentType.discover(manifest),/must return application\/json/);
const badProtocol=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2099-01-01",serverInfo:{name:"bad"}}}),{status:200,headers:{"content-type":"application/json"}})});
await assert.rejects(()=>badProtocol.discover(manifest),/unsupported protocol version/);
const badSession=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:200,headers:{"content-type":"application/json","mcp-session-id":"bad session value"}})});
await assert.rejects(()=>badSession.discover(manifest),/invalid session identifier/);
const badNotification=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async(url,options)=>{
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") return new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:200,headers:{"content-type":"application/json"}});
 return new Response("unexpected body",{status:200,headers:{"content-type":"text/plain"}});
}});
await assert.rejects(()=>badNotification.discover(manifest),/rejected the initialized notification/);
const redirect=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>{throw new TypeError("redirect blocked");}});
await assert.rejects(()=>redirect.discover(manifest),/redirect blocked/);
const oversized=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response("x".repeat(270*1024),{status:200,headers:{"content-type":"application/json"}})});
await assert.rejects(()=>oversized.discover(manifest),/response exceeds the configured size limit/);

const ambiguousEnvelope=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}},error:{code:0,message:"ambiguous"}}),{status:200,headers:{"content-type":"application/json"}})});
await assert.rejects(()=>ambiguousEnvelope.discover(manifest),/result\/error combination/);
const changedSession=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async(url,options)=>{
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") return new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:200,headers:{"content-type":"application/json","mcp-session-id":"session-one"}});
 if(payload.method==="notifications/initialized") return new Response(null,{status:202,headers:{"mcp-session-id":"session-two"}});
 throw new Error("Session mismatch must stop discovery before tools/list.");
}});
await assert.rejects(()=>changedSession.discover(manifest),/changed its session identifier/);
const noContent=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(null,{status:204})});
await assert.rejects(()=>noContent.discover(manifest),/request failed/);
const badNotification204=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async(url,options)=>{
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") return new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Test",version:"1"}}}),{status:200,headers:{"content-type":"application/json"}});
 return new Response(null,{status:204});
}});
await assert.rejects(()=>badNotification204.discover(manifest),/rejected the initialized notification/);
const sseTransport=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async(url,options)=>{
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") return new Response("event: message\ndata: "+JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"SSE Test",version:"1"}}})+"\n\n",{status:200,headers:{"content-type":"text/event-stream"}});
 if(payload.method==="notifications/initialized") return new Response(null,{status:202});
 if(payload.method==="tools/list") return new Response(JSON.stringify({jsonrpc:"2.0",id:2,result:{tools:manifest.tools}}),{status:200,headers:{"content-type":"application/json"}});
 throw new Error("Unexpected method.");
}});
const sseDiscovered=await sseTransport.discover(manifest);
assert.equal(sseDiscovered.serverInfo.name,"SSE Test");
let persistentStreamCancelled=false;
const persistentSse=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async(url,options)=>{
 const payload=JSON.parse(options.body);
 if(payload.method==="initialize") {
  const stream=new ReadableStream({
   start(controller) {
    const encoder=new TextEncoder();
    controller.enqueue(encoder.encode("event: message\\ndata: "+JSON.stringify({jsonrpc:"2.0",method:"notifications/progress",params:{progress:1}})+"\\n\\n"));
    controller.enqueue(encoder.encode("event: message\\ndata: "+JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"Persistent SSE",version:"1"}}})+"\\n\\n"));
   },
   cancel(){persistentStreamCancelled=true;}
  });
  return new Response(stream,{status:200,headers:{"content-type":"text/event-stream"}});
 }
 if(payload.method==="notifications/initialized") return new Response(null,{status:202});
 if(payload.method==="tools/list") return new Response(JSON.stringify({jsonrpc:"2.0",id:2,result:{tools:manifest.tools}}),{status:200,headers:{"content-type":"application/json"}});
 throw new Error("Unexpected method.");
}});
const persistentResult=await persistentSse.discover(manifest);
assert.equal(persistentResult.serverInfo.name,"Persistent SSE");
assert.equal(persistentStreamCancelled,true,"SSE response stream must be cancelled after the matching response arrives.");
const unexpectedSseId=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response("data: "+JSON.stringify({jsonrpc:"2.0",id:99,result:{unexpected:true}})+"\\n\\n",{status:200,headers:{"content-type":"text/event-stream"}})});
await assert.rejects(()=>unexpectedSseId.discover(manifest),/unsupported server-initiated request or unexpected response/);
const invalidLength=createMcpTransport({allowedHosts:["mcp.example.org"],guardedFetch:async()=>new Response(JSON.stringify({jsonrpc:"2.0",id:1,result:{}}),{status:200,headers:{"content-type":"application/json","content-length":"unknown"}})});
await assert.rejects(()=>invalidLength.discover(manifest),/invalid Content-Length/);

console.log("MCP transport security tests passed.");
