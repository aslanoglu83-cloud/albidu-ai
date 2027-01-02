import {requiredPermission} from "../../integrations/src/integration-gateway.mjs";

const PROVIDERS=Object.freeze({
  github:{
    tools:[
      ["list_public_repositories","List public repositories for the connected GitHub account or a named user.",{username:{type:"string",maxLength:39},limit:{type:"integer",minimum:1,maximum:100}}],
      ["get_repository","Read metadata for a public GitHub repository.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100}},["owner","repo"]],
      ["list_repository_contents","List files and folders in a GitHub repository path.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100},path:{type:"string",maxLength:1024},ref:{type:"string",maxLength:128}},["owner","repo"]],
      ["get_repository_file","Read one file from a GitHub repository.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100},path:{type:"string",minLength:1,maxLength:1024},ref:{type:"string",maxLength:128}},["owner","repo","path"]],
      ["list_issues","List issues in a GitHub repository.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100},state:{type:"string",enum:["open","closed","all"]},limit:{type:"integer",minimum:1,maximum:100}},["owner","repo"]],
      ["list_pull_requests","List pull requests in a GitHub repository.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100},state:{type:"string",enum:["open","closed","all"]},limit:{type:"integer",minimum:1,maximum:100}},["owner","repo"]],
      ["list_workflow_runs","List GitHub Actions workflow runs for a repository.",{owner:{type:"string",minLength:1,maxLength:100},repo:{type:"string",minLength:1,maxLength:100},limit:{type:"integer",minimum:1,maximum:100}},["owner","repo"]]
    ]
  },
  "google-workspace":{
    tools:[
      ["get_profile","Read the connected Google account profile.",{}],
      ["search_gmail","Search the connected Gmail mailbox.",{query:{type:"string",minLength:1,maxLength:300},limit:{type:"integer",minimum:1,maximum:100}},["query"]],
      ["get_gmail_message","Read metadata for a Gmail message by ID.",{messageId:{type:"string",minLength:5,maxLength:200}},["messageId"]],
      ["list_drive_files","List files and metadata in the connected Google Drive.",{limit:{type:"integer",minimum:1,maximum:100}}],
      ["list_calendar_events","List upcoming events in the connected Google Calendar.",{timeMin:{type:"string",maxLength:40},limit:{type:"integer",minimum:1,maximum:100}}]
    ]
  },
  slack:{
    tools:[
      ["auth_test","Check the connected Slack workspace identity.",{}],
      ["list_channels","List channels visible to the connected Slack account.",{limit:{type:"integer",minimum:1,maximum:200}}],
      ["read_channel_history","Read recent messages from a Slack channel.",{channelId:{type:"string",minLength:8,maxLength:32},limit:{type:"integer",minimum:1,maximum:100}},["channelId"]]
    ]
  },
  workspace:{
    tools:[
      ["list_workspace_items","List titles and IDs of the signed-in user’s saved projects, code, library items, assistants and visualizations.",{kind:{type:"string",enum:["projects","library","code","assistants","visualizations"]},limit:{type:"integer",minimum:1,maximum:50}}],
      ["get_workspace_item","Read one item from the signed-in user’s own AlBiDu workspace.",{id:{type:"string",minLength:36,maxLength:36,pattern:"^[0-9a-f-]{36}$"},kind:{type:"string",enum:["projects","library","code","assistants","visualizations"]}},["id","kind"]]
    ]
  },
  pubmed:{
    tools:[
      ["search_literature","Search PubMed for scientific literature.",{term:{type:"string",minLength:1,maxLength:400},limit:{type:"integer",minimum:1,maximum:50}},["term"]],
      ["fetch_record","Fetch PubMed record summaries by PMID.",{ids:{type:"array",minItems:1,maxItems:20,items:{type:"string",pattern:"^[0-9]{1,12}$"}}},["ids"]]
    ]
  }
});
const ALLOWED_PROVIDERS=new Set(Object.keys(PROVIDERS));
const MAX_TOOL_CALLS=3;
const MAX_TOOL_RESULT_CHARS=8000;

function schemaFor(tool) {
 const properties=tool[2];
 return {type:"object",properties:Object.fromEntries(Object.entries(properties).map(([name,schema])=>[name,{...schema,description:name}])),required:tool[3]||[],additionalProperties:false};
}
function toolFunctionName(providerId,toolName) {
 return "albidu_"+providerId.replace(/-/g,"_")+"_"+toolName;
}
function validateValue(schema,value,path) {
 if(schema.type==="object"){
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)throw new Error(path+" must be an object");
  const props=schema.properties||{};
  for(const key of schema.required||[])if(!Object.prototype.hasOwnProperty.call(value,key))throw new Error(path+" missing "+key);
  for(const [key,item] of Object.entries(value)){if(!Object.prototype.hasOwnProperty.call(props,key))throw new Error(path+" contains unsupported field "+key);validateValue(props[key],item,path+"."+key);}
 }else if(schema.type==="string"){
  if(typeof value!=="string")throw new Error(path+" must be a string");
  if(schema.minLength!==undefined&&value.length<schema.minLength||schema.maxLength!==undefined&&value.length>schema.maxLength)throw new Error(path+" has invalid length");
  if(schema.enum&&!schema.enum.includes(value))throw new Error(path+" has unsupported value");
  if(schema.pattern&&!new RegExp(schema.pattern).test(value))throw new Error(path+" has invalid format");
 }else if(schema.type==="integer"){
  if(!Number.isSafeInteger(value)||schema.minimum!==undefined&&value<schema.minimum||schema.maximum!==undefined&&value>schema.maximum)throw new Error(path+" must be an allowed integer");
 }else if(schema.type==="array"){
  if(!Array.isArray(value)||schema.minItems!==undefined&&value.length<schema.minItems||schema.maxItems!==undefined&&value.length>schema.maxItems)throw new Error(path+" has invalid array length");
  value.forEach((item,index)=>validateValue(schema.items,item,path+"["+index+"]"));
 }else throw new Error("Unsupported agent tool schema");
}
export function buildAgentToolset({enabledProviders=[],connections=[]}={}) {
 const enabled=new Set(Array.isArray(enabledProviders)?enabledProviders.filter(id=>ALLOWED_PROVIDERS.has(id)):[]);
 const tools=[],toolMap=Object.create(null);
 for(const providerId of enabled){
  const provider=PROVIDERS[providerId];
  const connection=(providerId==="pubmed"||providerId==="workspace")?null:connections.find(row=>row?.provider_id===providerId&&row?.status==="connected"&&typeof row.id==="string");
  if(providerId!=="pubmed"&&providerId!=="workspace"&&!connection)continue;
  const grants=new Set(Array.isArray(connection?.granted_permissions)?connection.granted_permissions:[]);
  for(const [toolName,description,properties,required] of provider.tools){
   const permission=providerId==="pubmed"||providerId==="workspace"?null:requiredPermission(providerId,toolName);
   if(permission&&!grants.has(permission))continue;
   const name=toolFunctionName(providerId,toolName);
   const parameters=schemaFor([toolName,description,properties,required]);
   tools.push({type:"function",function:{name,description,parameters}});
   toolMap[name]={providerId,connectionId:connection?.id||null,toolName,parameters};
  }
 }
 return {tools,toolMap};
}
export function filterAgentToolset(toolset,allowedProviders=[]) {
 const allowed=new Set(Array.isArray(allowedProviders)?allowedProviders:[]);
 const tools=[],toolMap=Object.create(null);
 for(const tool of Array.isArray(toolset?.tools)?toolset.tools:[]){
  const name=tool?.function?.name;
  const mapping=name?toolset?.toolMap?.[name]:null;
  if(!mapping||!allowed.has(mapping.providerId))continue;
  tools.push(tool);
  toolMap[name]=mapping;
 }
 return {tools,toolMap};
}
function parseArguments(raw) {
 if(typeof raw==="string"){if(raw.length>12000)throw new Error("Tool arguments exceed the 12 KB limit");try{return JSON.parse(raw);}catch{throw new Error("Tool arguments were not valid JSON");}}
 return raw;
}
function boundedToolContent(value) {
 let serialized;
 try{serialized=JSON.stringify(value);}catch{serialized=JSON.stringify({ok:false,error:"Tool result could not be serialized"});}
 if(serialized.length<=MAX_TOOL_RESULT_CHARS)return serialized;
 return JSON.stringify({truncated:true,preview:serialized.slice(0,MAX_TOOL_RESULT_CHARS-120)});
}
function structuredCalls(result) {
 const message=result?.choices?.[0]?.message;
 if(!message||!Array.isArray(message.tool_calls))return {message,calls:[]};
 const calls=message.tool_calls.filter(call=>call?.type==="function"&&typeof call.id==="string"&&call.id.length<=128&&typeof call.function?.name==="string");
 return {message,calls};
}
export async function runAgentToolLoop({ai,model,input,toolset,invoke,runAIWithRetry,maxToolCalls=MAX_TOOL_CALLS}={}) {
 if(!toolset||!Array.isArray(toolset.tools)||!toolset.tools.length)return runAIWithRetry(ai,model,input);
 if(typeof invoke!=="function"||typeof runAIWithRetry!=="function")throw new TypeError("Agent tool loop requires invocation and inference functions");
 const limit=Math.max(1,Math.min(MAX_TOOL_CALLS,Number(maxToolCalls)||MAX_TOOL_CALLS));
 const messages=[...(Array.isArray(input?.messages)?input.messages:[])];
 let totalCalls=0;
 const inferWithTools = async () => {
  try {
   return await runAIWithRetry(ai,model,{...input,messages,tools:toolset.tools,stream:false});
  } catch(error) {
   const message=String(error?.message||error||"");
   if(!/(?:tool|function.?call|schema|unsupported parameter|invalid argument)/i.test(message)) throw error;
   const plainInput={...input,messages,stream:false};
   delete plainInput.tools;
   return runAIWithRetry(ai,model,plainInput);
  }
 };
 let result=await inferWithTools();
 for(let round=0;round<limit;round++){
  const {message,calls}=structuredCalls(result);
  if(!calls.length)return result;
  const assistantCalls=calls.slice(0,limit-totalCalls);
  if(!assistantCalls.length)break;
  messages.push({role:"assistant",content:typeof message?.content==="string"?message.content:null,tool_calls:assistantCalls});
  for(const call of assistantCalls){
   totalCalls++;
   const mapping=toolset.toolMap[call.function.name];
   let content;
   try{
    if(!mapping)throw new Error("Tool not in user-approved toolset");
    const args=parseArguments(call.function.arguments);
    validateValue(mapping.parameters,args,"arguments");
    const toolResult=await invoke({...mapping,input:args});
    content=boundedToolContent({ok:true,result:toolResult});
   }catch{
    content=boundedToolContent({ok:false,error:"This read-only integration tool was denied or unavailable. Check the connection and granted permissions."});
   }
   messages.push({role:"tool",tool_call_id:call.id,content});
  }
  result=await inferWithTools();
 }
 const {message,calls}=structuredCalls(result);
 if(calls.length){
  const safeCalls=calls.filter(call=>typeof call.id==="string"&&call.id.length<=128);
  if(safeCalls.length){
   messages.push({role:"assistant",content:typeof message?.content==="string"?message.content:null,tool_calls:safeCalls});
   for(const call of safeCalls)messages.push({role:"tool",tool_call_id:call.id,content:boundedToolContent({ok:false,error:"The read-only tool-call limit for this message has been reached. Answer using the results already collected."})});
  }
  const plainInput={...input,messages,stream:false};
  delete plainInput.tools;
  return runAIWithRetry(ai,model,plainInput);
 }
 return result;
}
