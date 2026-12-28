import {validateMcpServerManifest} from "./untrusted-extension-manifests.mjs";

const PROTOCOL_VERSION="2025-03-26";
const MAX_RESPONSE_BYTES=256*1024;
const MAX_REQUEST_BYTES=32*1024;
const MAX_TOOL_RESULT_BYTES=64*1024;
const TIMEOUT_MS=8000;
const SAFE_HEADERS={"content-type":"application/json","accept":"application/json, text/event-stream"};

function byteLength(value) { return new TextEncoder().encode(value).byteLength; }
function safeSessionId(value) {
 if(value===null||value===undefined||value==="") return null;
 if(typeof value!=="string"||value.length>256||! /^[A-Za-z0-9._:-]+$/.test(value)) throw new Error("MCP server returned an invalid session identifier.");
 return value;
}
export function validateMcpToolArguments(schema,value,path="arguments") {
 if(schema.type==="object") {
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype) throw new Error(path+" must be an object.");
  const props=schema.properties||{};
  for(const key of schema.required||[]) if(!Object.prototype.hasOwnProperty.call(value,key)) throw new Error(path+" is missing required field: "+key);
  for(const [key,item] of Object.entries(value)) {
   if(!Object.prototype.hasOwnProperty.call(props,key)) throw new Error(path+" contains an unsupported field: "+key);
   validateMcpToolArguments(props[key],item,path+"."+key);
  }
  return true;
 }
 if(schema.type==="string") {
  if(typeof value!=="string") throw new Error(path+" must be a string.");
  if(schema.minLength!==undefined&&value.length<schema.minLength||schema.maxLength!==undefined&&value.length>schema.maxLength) throw new Error(path+" has an invalid string length.");
 } else if(schema.type==="integer") {
  if(!Number.isSafeInteger(value)) throw new Error(path+" must be a safe integer.");
  if(schema.minimum!==undefined&&value<schema.minimum||schema.maximum!==undefined&&value>schema.maximum) throw new Error(path+" is outside the permitted numeric range.");
 } else if(schema.type==="number") {
  if(typeof value!=="number"||!Number.isFinite(value)) throw new Error(path+" must be a finite number.");
  if(schema.minimum!==undefined&&value<schema.minimum||schema.maximum!==undefined&&value>schema.maximum) throw new Error(path+" is outside the permitted numeric range.");
 } else if(schema.type==="boolean") {
  if(typeof value!=="boolean") throw new Error(path+" must be a boolean.");
 } else if(schema.type==="array") {
  if(!Array.isArray(value)) throw new Error(path+" must be an array.");
  if(schema.minItems!==undefined&&value.length<schema.minItems||schema.maxItems!==undefined&&value.length>schema.maxItems) throw new Error(path+" has an invalid array length.");
  value.forEach((item,index)=>validateMcpToolArguments(schema.items,item,path+"["+index+"]"));
 } else throw new Error("Unsupported MCP input schema type.");
 if(schema.enum&&!schema.enum.some(item=>Object.is(item,value))) throw new Error(path+" is not an allowed enum value.");
 return true;
}
function boundedJson(value,maxBytes,label) {
 const text=JSON.stringify(value);
 if(byteLength(text)>maxBytes) throw new Error(label+" exceeds the configured size limit.");
 return text;
}
function validateRpcEnvelope(value,expectedId) {
 if(!value||typeof value!=="object"||Array.isArray(value)||value.jsonrpc!=="2.0"||value.id!==expectedId) throw new Error("MCP server returned an invalid JSON-RPC envelope.");
 const hasResult=Object.prototype.hasOwnProperty.call(value,"result");
 const hasError=Object.prototype.hasOwnProperty.call(value,"error");
 if(hasResult===hasError) throw new Error("MCP server returned an invalid JSON-RPC result/error combination.");
 if(hasError) {
  const error=value.error;
  if(!error||typeof error!=="object"||Array.isArray(error)||!Number.isInteger(error.code)||typeof error.message!=="string") throw new Error("MCP server returned a malformed JSON-RPC error.");
  throw new Error("MCP server returned a JSON-RPC error.");
 }
 return value.result;
}
function mergeSessionId(previous,next) {
 const current=safeSessionId(previous);
 const received=safeSessionId(next);
 if(current&&received&&current!==received) throw new Error("MCP server changed its session identifier unexpectedly.");
 return received||current;
}
async function readBoundedJson(response,maxBytes,expectedId) {
 if(!response||response.status!==200) throw new Error("MCP server request failed.");
 const type=(response.headers?.get("content-type")||"").split(";",1)[0].trim().toLowerCase();
 if(type!=="application/json"&&type!=="text/event-stream") throw new Error("MCP server must return application/json or text/event-stream; redirects are disabled.");
 const declaredHeader=response.headers?.get("content-length");
 if(declaredHeader!==null&&declaredHeader!==undefined) {
  if(!/^\\d+$/.test(declaredHeader)) throw new Error("MCP server response has an invalid Content-Length.");
  if(Number(declaredHeader)>maxBytes) throw new Error("MCP server response exceeds the configured size limit.");
 }
 if(type==="application/json") {
  let text="";
  if(response.body?.getReader) {
   const reader=response.body.getReader(),decoder=new TextDecoder();
   let total=0;
   try {
    while(true) {
     const {done,value}=await reader.read();
     if(done) break;
     total+=value.byteLength;
     if(total>maxBytes) { await reader.cancel(); throw new Error("MCP server response exceeds the configured size limit."); }
     text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
   } finally { try{reader.releaseLock();}catch{} }
  } else {
   text=await response.text();
   if(byteLength(text)>maxBytes) throw new Error("MCP server response exceeds the configured size limit.");
  }
  try{return JSON.parse(text);}catch{throw new Error("MCP server returned invalid JSON.");}
 }
 if(!response.body?.getReader) {
  const text=await response.text();
  if(byteLength(text)>maxBytes) throw new Error("MCP server response exceeds the configured size limit.");
  return parseMcpSseResponse(text,expectedId);
 }
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let buffer="",total=0;
 try {
  while(true) {
   const {done,value}=await reader.read();
   if(done) break;
   total+=value.byteLength;
   if(total>maxBytes) throw new Error("MCP server response exceeds the configured size limit.");
   buffer+=decoder.decode(value,{stream:true});
   const parsed=takeMcpSseResponse(buffer,expectedId);
   buffer=parsed.remaining;
   if(parsed.response) {
    try{await reader.cancel();}catch{}
    return parsed.response;
   }
  }
  buffer+=decoder.decode();
  const parsed=takeMcpSseResponse(buffer,expectedId,true);
  if(parsed.response) return parsed.response;
  throw new Error("MCP SSE stream ended before the expected JSON-RPC response arrived.");
 } finally { try{reader.releaseLock();}catch{} }
}
function parseMcpSseResponse(text,expectedId) {
 const parsed=takeMcpSseResponse(text,expectedId,true);
 if(!parsed.response) throw new Error("MCP SSE stream did not contain the expected JSON-RPC response.");
 return parsed.response;
}
function takeMcpSseResponse(input,expectedId,final=false) {
 const normalized=input.replace(/\\r\\n/g,"\\n").replace(/\\r/g,"\\n");
 const events=normalized.split("\\n\\n");
 const remainder=final?"":events.pop()||"";
 for(const event of events) {
  const data=event.split("\\n").filter(line=>line.startsWith("data:")).map(line=>line.slice(5).replace(/^ /,""));
  if(!data.length) continue;
  let payload;
  try{payload=JSON.parse(data.join("\\n"));}catch{throw new Error("MCP server returned invalid SSE data.");}
  if(!payload||typeof payload!=="object"||Array.isArray(payload)||payload.jsonrpc!=="2.0") throw new Error("MCP SSE stream contained an invalid JSON-RPC message.");
  if(Object.prototype.hasOwnProperty.call(payload,"id")) {
   if(payload.id!==expectedId) throw new Error("MCP SSE stream contained an unsupported server-initiated request or unexpected response.");
   return {response:payload,remaining:remainder};
  }
  if(typeof payload.method!=="string") throw new Error("MCP SSE stream contained an invalid server notification.");
 }
 if(final&&remainder.trim()) {
  const data=remainder.split("\\n").filter(line=>line.startsWith("data:")).map(line=>line.slice(5).replace(/^ /,""));
  if(data.length) {
   let payload;
   try{payload=JSON.parse(data.join("\\n"));}catch{throw new Error("MCP server returned invalid SSE data.");}
   if(!payload||typeof payload!=="object"||Array.isArray(payload)||payload.jsonrpc!=="2.0") throw new Error("MCP SSE stream contained an invalid JSON-RPC message.");
   if(Object.prototype.hasOwnProperty.call(payload,"id")) {
    if(payload.id!==expectedId) throw new Error("MCP SSE stream contained an unsupported server-initiated request or unexpected response.");
    return {response:payload,remaining:""};
   }
   if(typeof payload.method!=="string") throw new Error("MCP SSE stream contained an invalid server notification.");
  }
 }
 return {response:null,remaining:remainder};
}
export function createMcpTransport({guardedFetch,allowedHosts=[],timeoutMs=TIMEOUT_MS,now=()=>Date.now()}={}) {
 if(typeof guardedFetch!=="function") throw new TypeError("MCP transport requires an explicitly supplied network-guarded fetch; ambient fetch is forbidden.");
 if(!Array.isArray(allowedHosts)||allowedHosts.length===0) throw new Error("MCP transport requires an administrator-managed hostname allowlist.");
 if(!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>15000) throw new Error("MCP timeout must be between 1 and 15 seconds.");
 const hostAllowlist=[...new Set(allowedHosts.map(x=>String(x).toLowerCase()))];
 async function post(endpoint,payload,sessionId=null) {
  const body=boundedJson(payload,MAX_REQUEST_BYTES,"MCP request");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try {
   const requestedSession=safeSessionId(sessionId);
   const headers={...SAFE_HEADERS};
   if(requestedSession) headers["mcp-session-id"]=requestedSession;
   const response=await guardedFetch(endpoint,{method:"POST",headers,body,redirect:"error",signal:controller.signal,credentials:"omit",cache:"no-store"});
   const session=mergeSessionId(requestedSession,response.headers?.get("mcp-session-id"));
   const data=await readBoundedJson(response,MAX_RESPONSE_BYTES,payload.id);
   return {data,session};
  } catch(error) {
   if(error?.name==="AbortError") throw new Error("MCP server timed out.");
   throw error;
  } finally { clearTimeout(timer); }
 }
 async function notifyInitialized(endpoint,sessionId=null) {
  const body=boundedJson({jsonrpc:"2.0",method:"notifications/initialized"},MAX_REQUEST_BYTES,"MCP notification");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try {
   const requestedSession=safeSessionId(sessionId);
   const headers={...SAFE_HEADERS};
   if(requestedSession) headers["mcp-session-id"]=requestedSession;
   const response=await guardedFetch(endpoint,{method:"POST",headers,body,redirect:"error",signal:controller.signal,credentials:"omit",cache:"no-store"});
   if(response.status!==202) throw new Error("MCP server rejected the initialized notification.");
   return mergeSessionId(requestedSession,response.headers?.get("mcp-session-id"));
  } catch(error) {
   if(error?.name==="AbortError") throw new Error("MCP server timed out.");
   throw error;
  } finally { clearTimeout(timer); }
 }
 function validatedManifest(manifest) {
  return validateMcpServerManifest(manifest,{allowedHosts:hostAllowlist});
 }
 return Object.freeze({
  async discover(manifest) {
   const safe=validatedManifest(manifest);
   const init=await post(safe.endpoint,{jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:PROTOCOL_VERSION,capabilities:{},clientInfo:{name:"AlBiDu AI",version:"1.0"}}});
   const initResult=validateRpcEnvelope(init.data,1);
   if(initResult?.protocolVersion!==PROTOCOL_VERSION||!initResult?.serverInfo||typeof initResult.serverInfo.name!=="string"||typeof initResult.serverInfo.version!=="string"||initResult.serverInfo.name.length>100||initResult.serverInfo.version.length>80) throw new Error("MCP initialize response is incomplete or uses an unsupported protocol version.");
   const session=await notifyInitialized(safe.endpoint,init.session);
   const listed=await post(safe.endpoint,{jsonrpc:"2.0",id:2,method:"tools/list",params:{}},session);
   const result=validateRpcEnvelope(listed.data,2);
   if(!Array.isArray(result?.tools)||result.tools.length>40) throw new Error("MCP tools/list response is invalid.");
   const allowed=new Map(safe.tools.map(t=>[t.name,t]));
   const discovered=[];
   for(const tool of result.tools) {
    if(!tool||typeof tool.name!=="string"||!allowed.has(tool.name)) continue;
    const approved=allowed.get(tool.name);
    if(typeof tool.description!=="string"||tool.description.length>500) continue;
    if(JSON.stringify(tool.inputSchema)!==JSON.stringify(approved.inputSchema)) continue;
    discovered.push({name:tool.name,description:approved.description,inputSchema:approved.inputSchema});
   }
   return Object.freeze({serverInfo:initResult.serverInfo,sessionId:listed.session,tools:Object.freeze(discovered)});
  },
  async call({manifest,sessionId,toolName,args={}}) {
   const safe=validatedManifest(manifest);
   const approved=safe.tools.find(t=>t.name===toolName);
   if(!approved) throw new Error("MCP tool is not in the administrator-approved manifest.");
   validateMcpToolArguments(approved.inputSchema,args);
   boundedJson(args,MAX_REQUEST_BYTES,"MCP tool arguments");
   const response=await post(safe.endpoint,{jsonrpc:"2.0",id:3,method:"tools/call",params:{name:toolName,arguments:args}},sessionId);
   const result=validateRpcEnvelope(response.data,3);
   const serialized=boundedJson(result,MAX_TOOL_RESULT_BYTES,"MCP tool result");
   if(result?.isError===true) throw new Error("MCP tool reported an execution error.");
   return Object.freeze({result,sessionId:response.session,receivedAt:now(),bytes:byteLength(serialized)});
  }
 });
}
