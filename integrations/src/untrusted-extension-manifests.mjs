// Declarative validators for untrusted MCP server manifests and Skill packages.
// These functions validate metadata only; they never fetch, import, evaluate or execute package code.
const ID=/^[a-z][a-z0-9-]{1,48}$/;
const NAME=/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;
const FORBIDDEN_KEYS=new Set(["command","args","env","cwd","executable","entrypoint","script","scripts","runtime","shell","code","install","postinstall"]);
const RESERVED_HOSTS=new Set(["localhost","metadata.google.internal"]);
function assertPlainObject(value,label) {
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype) throw new TypeError(label+" must be a plain object.");
}
function assertNoExecutableFields(value,path="manifest",depth=0) {
 if(depth>8) throw new Error("Manifest nesting exceeds the supported limit.");
 if(Array.isArray(value)) { if(value.length>100) throw new Error("Manifest array exceeds the supported limit."); value.forEach((v,i)=>assertNoExecutableFields(v,path+"["+i+"]",depth+1)); return; }
 if(value&&typeof value==="object") {
  for(const [key,item] of Object.entries(value)) {
   if(FORBIDDEN_KEYS.has(key.toLowerCase())) throw new Error("Executable or host-process field is forbidden: "+path+"."+key);
   assertNoExecutableFields(item,path+"."+key,depth+1);
  }
 }
}
function validateHttpsEndpoint(raw,allowedHosts) {
 if(typeof raw!=="string"||raw.length>2048) throw new Error("MCP endpoint must be a valid HTTPS URL.");
 let url; try{url=new URL(raw);}catch{throw new Error("MCP endpoint must be a valid HTTPS URL.");}
 const host=url.hostname.toLowerCase();
 if(url.protocol!=="https:"||url.username||url.password||url.hash||url.search||url.port&&url.port!=="443") throw new Error("MCP endpoint must use HTTPS without credentials, query, fragment or a non-standard port.");
 if(!host||RESERVED_HOSTS.has(host)||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||host.endsWith(".test")) throw new Error("MCP endpoint host is not allowed.");
 if(host.includes(":")||/^\d+(?:\.\d+){3}$/.test(host)) throw new Error("MCP endpoint must use a DNS hostname, not an IP literal.");
 if(!Array.isArray(allowedHosts)||!allowedHosts.includes(host)) throw new Error("MCP endpoint hostname must be explicitly allowlisted.");
 return url.toString();
}
function validateJsonSchemaSubset(schema,depth=0) {
 assertPlainObject(schema,"Tool input schema");
 if(depth>5) throw new Error("Tool schema nesting exceeds the supported limit.");
 const allowedTypes=new Set(["object","string","integer","number","boolean","array"]);
 if(!allowedTypes.has(schema.type)) throw new Error("Unsupported tool schema type.");
 const allowedKeys=new Set(["type","description","properties","required","additionalProperties","items","enum","minimum","maximum","minLength","maxLength","minItems","maxItems"]);
 for(const key of Object.keys(schema)) if(!allowedKeys.has(key)) throw new Error("Unsupported JSON Schema keyword: "+key);
 if(schema.type==="object") {
  if(schema.additionalProperties!==false) throw new Error("Tool object schemas must set additionalProperties:false.");
  const props=schema.properties||{}; assertPlainObject(props,"Tool schema properties");
  if(Object.keys(props).length>40) throw new Error("Too many tool input fields.");
  for(const [key,child] of Object.entries(props)) { if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key)) throw new Error("Invalid tool input field name."); validateJsonSchemaSubset(child,depth+1); }
  if(schema.required!==undefined&&(!Array.isArray(schema.required)||schema.required.some(x=>typeof x!=="string"||!(x in props)))) throw new Error("Tool required fields must reference declared properties.");
 } else if(schema.type==="array") {
  if(!schema.items) throw new Error("Array tool fields require an item schema.");
  validateJsonSchemaSubset(schema.items,depth+1);
 }
 if(schema.description!==undefined&&(typeof schema.description!=="string"||schema.description.length>500)) throw new Error("Tool schema description is too long.");
 return true;
}
export function validateMcpServerManifest(manifest,{allowedHosts=[]}={}) {
 assertPlainObject(manifest,"MCP manifest");
 assertNoExecutableFields(manifest);
 if(manifest.version!=="1"||typeof manifest.id!=="string"||!ID.test(manifest.id)||typeof manifest.name!=="string"||!NAME.test(manifest.name)) throw new Error("MCP manifest identity or version is invalid.");
 const endpoint=validateHttpsEndpoint(manifest.endpoint,allowedHosts);
 if(!Array.isArray(manifest.tools)||manifest.tools.length<1||manifest.tools.length>40) throw new Error("MCP manifest must declare 1–40 tools.");
 const seen=new Set();
 const tools=manifest.tools.map(tool=>{
  assertPlainObject(tool,"MCP tool");
  if(typeof tool.name!=="string"||!/^[a-z][a-z0-9_-]{1,63}$/.test(tool.name)||seen.has(tool.name)) throw new Error("MCP tool names must be unique valid identifiers.");
  seen.add(tool.name);
  if(typeof tool.description!=="string"||!tool.description.trim()||tool.description.length>500) throw new Error("MCP tool description is required and limited to 500 characters.");
  validateJsonSchemaSubset(tool.inputSchema);
  return {name:tool.name,description:tool.description,inputSchema:tool.inputSchema};
 });
 return Object.freeze({version:"1",id:manifest.id,name:manifest.name,endpoint,tools:Object.freeze(tools)});
}
export function validateSkillPackageManifest(manifest) {
 assertPlainObject(manifest,"Skill manifest");
 assertNoExecutableFields(manifest);
 if(manifest.version!=="1"||typeof manifest.id!=="string"||!ID.test(manifest.id)||typeof manifest.name!=="string"||!NAME.test(manifest.name)) throw new Error("Skill manifest identity or version is invalid.");
 if(typeof manifest.description!=="string"||!manifest.description.trim()||manifest.description.length>500) throw new Error("Skill description is required and limited to 500 characters.");
 if(typeof manifest.instructions!=="string"||!manifest.instructions.trim()||manifest.instructions.length>20000) throw new Error("Skill instructions must be plain text/Markdown up to 20 KB.");
 if(/<\/?(script|iframe|object|embed)\b|javascript\s*:|data\s*:\s*text\/html/i.test(manifest.instructions)) throw new Error("Skill instructions contain active content and were rejected.");
 return Object.freeze({version:"1",id:manifest.id,name:manifest.name,description:manifest.description,instructions:manifest.instructions,executionMode:"instruction_only",requiresReview:true});
}
