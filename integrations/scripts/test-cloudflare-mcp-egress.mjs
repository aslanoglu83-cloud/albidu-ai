import assert from "node:assert/strict";
import {createCloudflareMcpGuardedFetch} from "../src/cloudflare-mcp-egress.mjs";
const calls=[];
const fetchImpl=async(url,init)=>{calls.push({url,init});return new Response("{}",{status:200,headers:{"content-type":"application/json"}});};
const guarded=createCloudflareMcpGuardedFetch({fetchImpl,allowedHosts:["mcp.example.org"]});
const body=JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{}});
const headers={"content-type":"application/json","accept":"application/json, text/event-stream"};
const response=await guarded("https://mcp.example.org/api",{method:"POST",headers,body,redirect:"error"});
assert.equal(response.status,200);
assert.equal(calls.length,1);
assert.equal(calls[0].init.redirect,"error");
assert.equal(calls[0].init.credentials,"omit");
assert.equal(calls[0].init.cache,"no-store");
assert.equal(calls[0].init.method,"POST");
assert.ok(calls[0].init.signal instanceof AbortSignal,"Guarded fetch must always receive a timeout signal.");
const callerSignal=new AbortController().signal;
await guarded("https://mcp.example.org/api",{method:"POST",headers,body,signal:callerSignal});
assert.notEqual(calls[1].init.signal,callerSignal,"Caller-provided signal must not disable the guard timeout.");
assert.ok(calls[1].init.signal instanceof AbortSignal,"Combined caller and timeout signal must be passed to fetch.");
const acceptedCallCount = calls.length;
for(const [url,init,pattern] of [
 ["http://mcp.example.org/api",{method:"POST",headers,body},/HTTPS/],
 ["https://evil.example.org/api",{method:"POST",headers,body},/allowlist/],
 ["https://mcp.example.org:8443/api",{method:"POST",headers,body},/non-standard ports/],
 ["https://user@mcp.example.org/api",{method:"POST",headers,body},/credentials/],
 ["https://mcp.example.org/api?x=1",{method:"POST",headers,body},/query/],
 ["https://mcp.example.org/api",{method:"GET",headers,body},/POST/],
 ["https://mcp.example.org/api",{method:"POST",headers,body,redirect:"follow"},/redirects/],
 ["https://mcp.example.org/api",{method:"POST",headers:{...headers,authorization:"Bearer secret"},body},/forbidden header/],
 ["https://mcp.example.org/api",{method:"POST",headers:{"content-type":"application/json","accept":"application/json"},body},/JSON\/SSE response headers/],
 ["https://mcp.example.org/api",{method:"POST",headers,body:"not-json"},/valid JSON/],
 ["https://mcp.example.org/api",{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",id:4,method:"admin/delete"})},/protocol methods/],
 ["https://mcp.example.org/api",{method:"POST",headers,body:"x".repeat(33000)},/32 KB/]
]) await assert.rejects(()=>guarded(url,init),pattern);
assert.equal(calls.length,acceptedCallCount,"Rejected requests must not reach fetch.");
for (const host of ["127.0.0.1","localhost","api.internal","service.local","test.example","hidden.invalid","node.onion","1.2.3.4.arpa","0x7f000001","127.1","2130706433"]) {
  assert.throws(()=>createCloudflareMcpGuardedFetch({fetchImpl,allowedHosts:[host]}),/public DNS/);
}
assert.throws(()=>createCloudflareMcpGuardedFetch({allowedHosts:["mcp.example.org"]}),/explicitly supplied/);
console.log("Cloudflare MCP egress guard tests passed.");
