// Declarative validators for untrusted MCP server manifests and Skill packages.
// These functions validate metadata only; they never fetch, import, evaluate or execute package code.
const ID=/^[a-z][a-z0-9-]{1,48}$/;
const NAME=/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;
const FORBIDDEN_KEYS=new Set(["command","args","env","cwd","executable","entrypoint","script","scripts","runtime","shell","code","install","postinstall"]);
const RESERVED_HOSTS=new Set(["localhost","metadata.google.internal"]);
const ROOT_MCP_KEYS=new Set(["version","id","name","endpoint","tools"]);
const TOOL_KEYS=new Set(["name","description","inputSchema"]);
const ROOT_SKILL_KEYS=new Set(["version","id","name","description","instructions"]);
const SCHEMA_KEYS=new Set(["type","description","properties","required","additionalProperties","items","enum","minimum","maximum","minLength","maxLength","minItems","maxItems"]);
const TYPES=new Set(["object","string","integer","number","boolean","array"]);
function assertPlainObject(value,label) {
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype) throw new TypeError(label+" must be a plain object.");
}
function assertOnlyKeys(value,allowed,label) {
 for(const key of Object.keys(value)) if(!allowed.has(key)) throw new Error("Unsupported "+label+" field: "+key);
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
 if(url.protocol!=="https:"||url.username||url.password||url.hash||url.search||(url.port&&url.port!=="443")) throw new Error("MCP endpoint must use HTTPS without credentials, query, fragment or a non-standard port.");
 const reservedSuffixes=[".localhost",".local",".internal",".test",".example",".invalid",".onion",".arpa"];
 const validDns=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host);
 if(!validDns||host.endsWith(".")||RESERVED_HOSTS.has(host)||reservedSuffixes.some(suffix=>host.endsWith(suffix))) throw new Error("MCP endpoint host is not an allowed public DNS hostname.");
 if(host.includes(":")||/^\\d+(?:\\.\\d+){3}$/.test(host)||/^0x[0-9a-f]+$/i.test(host)||/^\\d+$/.test(host)||host.split(".").every(label=>/^\\d+$/.test(label))) throw new Error("MCP endpoint must use a DNS hostname, not an IP literal.");
 if(!Array.isArray(allowedHosts)||!allowedHosts.some(x=>typeof x==="string"&&x.toLowerCase()===host)) throw new Error("MCP endpoint hostname must be explicitly allowlisted.");
 return url.toString();
}
function finiteBound(value,label,min,max) {
 if(!Number.isFinite(value)||value<min||value>max) throw new Error("Invalid "+label+" constraint.");
}
function validateJsonSchemaSubset(schema,depth=0) {
 assertPlainObject(schema,"Tool input schema");
 if(depth>5) throw new Error("Tool schema nesting exceeds the supported limit.");
 assertOnlyKeys(schema,SCHEMA_KEYS,"JSON Schema");
 if(!TYPES.has(schema.type)) throw new Error("Unsupported tool schema type.");
 if(schema.description!==undefined&&(typeof schema.description!=="string"||schema.description.length>500)) throw new Error("Tool schema description is too long.");
 if(schema.enum!==undefined) {
  if(!Array.isArray(schema.enum)||schema.enum.length<1||schema.enum.length>50) throw new Error("Tool schema enum must contain 1–50 values.");
  const serialized=schema.enum.map(v=>JSON.stringify(v));
  if(new Set(serialized).size!==serialized.length||schema.enum.some(v=>v===null||typeof v==="object")) throw new Error("Tool schema enum values must be unique primitives.");
  const valid=schema.type==="string"?schema.enum.every(v=>typeof v==="string"):schema.type==="boolean"?schema.enum.every(v=>typeof v==="boolean"):schema.type==="integer"?schema.enum.every(v=>Number.isSafeInteger(v)):schema.type==="number"?schema.enum.every(v=>typeof v==="number"&&Number.isFinite(v)):false;
  if(!valid) throw new Error("Tool schema enum values do not match the declared type.");
 }
 if(schema.minimum!==undefined||schema.maximum!==undefined) {
  if(schema.type!=="number"&&schema.type!=="integer") throw new Error("Numeric bounds are only valid for number or integer fields.");
  if(schema.minimum!==undefined) finiteBound(schema.minimum,"minimum",-1e12,1e12);
  if(schema.maximum!==undefined) finiteBound(schema.maximum,"maximum",-1e12,1e12);
  if(schema.minimum!==undefined&&schema.maximum!==undefined&&schema.minimum>schema.maximum) throw new Error("Minimum cannot exceed maximum.");
 }
 if(schema.minLength!==undefined||schema.maxLength!==undefined) {
  if(schema.type!=="string") throw new Error("Length bounds are only valid for string fields.");
  if(schema.minLength!==undefined) finiteBound(schema.minLength,"minLength",0,20000);
  if(schema.maxLength!==undefined) finiteBound(schema.maxLength,"maxLength",0,20000);
  if(schema.minLength!==undefined&&schema.maxLength!==undefined&&schema.minLength>schema.maxLength) throw new Error("minLength cannot exceed maxLength.");
 }
 if(schema.minItems!==undefined||schema.maxItems!==undefined) {
  if(schema.type!=="array") throw new Error("Item bounds are only valid for array fields.");
  if(schema.minItems!==undefined) finiteBound(schema.minItems,"minItems",0,100);
  if(schema.maxItems!==undefined) finiteBound(schema.maxItems,"maxItems",0,100);
  if(schema.minItems!==undefined&&schema.maxItems!==undefined&&schema.minItems>schema.maxItems) throw new Error("minItems cannot exceed maxItems.");
 }
 if(schema.type==="object") {
  if(schema.additionalProperties!==false) throw new Error("Tool object schemas must set additionalProperties:false.");
  const props=schema.properties||{}; assertPlainObject(props,"Tool schema properties");
  if(Object.keys(props).length>40) throw new Error("Too many tool input fields.");
  for(const [key,child] of Object.entries(props)) { if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key)) throw new Error("Invalid tool input field name."); validateJsonSchemaSubset(child,depth+1); }
  if(schema.required!==undefined) {
   if(!Array.isArray(schema.required)||schema.required.length>40||new Set(schema.required).size!==schema.required.length||schema.required.some(x=>typeof x!=="string"||!Object.prototype.hasOwnProperty.call(props,x))) throw new Error("Tool required fields must uniquely reference declared properties.");
  }
 } else {
  if(schema.properties!==undefined||schema.required!==undefined||schema.additionalProperties!==undefined) throw new Error("Object-only JSON Schema keywords used on a non-object field.");
 }
 if(schema.type==="array") {
  if(!schema.items) throw new Error("Array tool fields require an item schema.");
  validateJsonSchemaSubset(schema.items,depth+1);
 } else if(schema.items!==undefined) throw new Error("Array items schema used on a non-array field.");
 return true;
}
function deepFreeze(value) {
 if(value&&typeof value==="object"&&!Object.isFrozen(value)) { Object.freeze(value); for(const item of Object.values(value)) deepFreeze(item); }
 return value;
}
export function validateMcpServerManifest(manifest,{allowedHosts=[]}={}) {
 assertPlainObject(manifest,"MCP manifest"); assertOnlyKeys(manifest,ROOT_MCP_KEYS,"MCP manifest"); assertNoExecutableFields(manifest);
 if(manifest.version!=="1"||typeof manifest.id!=="string"||!ID.test(manifest.id)||typeof manifest.name!=="string"||!NAME.test(manifest.name)) throw new Error("MCP manifest identity or version is invalid.");
 const endpoint=validateHttpsEndpoint(manifest.endpoint,allowedHosts);
 if(!Array.isArray(manifest.tools)||manifest.tools.length<1||manifest.tools.length>40) throw new Error("MCP manifest must declare 1–40 tools.");
 const seen=new Set();
 const tools=manifest.tools.map(tool=>{
  assertPlainObject(tool,"MCP tool"); assertOnlyKeys(tool,TOOL_KEYS,"MCP tool");
  if(typeof tool.name!=="string"||!/^[a-z][a-z0-9_-]{1,63}$/.test(tool.name)||seen.has(tool.name)) throw new Error("MCP tool names must be unique valid identifiers.");
  seen.add(tool.name);
  if(typeof tool.description!=="string"||!tool.description.trim()||tool.description.length>500) throw new Error("MCP tool description is required and limited to 500 characters.");
  validateJsonSchemaSubset(tool.inputSchema);
  return {name:tool.name,description:tool.description,inputSchema:JSON.parse(JSON.stringify(tool.inputSchema))};
 });
 return deepFreeze({version:"1",id:manifest.id,name:manifest.name,endpoint,tools});
}
export function validateSkillPackageManifest(manifest) {
 assertPlainObject(manifest,"Skill manifest"); assertOnlyKeys(manifest,ROOT_SKILL_KEYS,"Skill manifest"); assertNoExecutableFields(manifest);
 if(manifest.version!=="1"||typeof manifest.id!=="string"||!ID.test(manifest.id)||typeof manifest.name!=="string"||!NAME.test(manifest.name)) throw new Error("Skill manifest identity or version is invalid.");
 if(typeof manifest.description!=="string"||!manifest.description.trim()||manifest.description.length>500) throw new Error("Skill description is required and limited to 500 characters.");
 if(typeof manifest.instructions!=="string"||!manifest.instructions.trim()||manifest.instructions.length>20000) throw new Error("Skill instructions must be plain text/Markdown up to 20 KB.");
 if(/<\/?(script|iframe|object|embed)\b|javascript\s*:|data\s*:\s*text\/html/i.test(manifest.instructions)) throw new Error("Skill instructions contain active content and were rejected.");
 return deepFreeze({version:"1",id:manifest.id,name:manifest.name,description:manifest.description,instructions:manifest.instructions,executionMode:"instruction_only",requiresReview:true});
}
