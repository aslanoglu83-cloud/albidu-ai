import assert from "node:assert/strict";
import {buildAgentToolset,filterAgentToolset,runAgentToolLoop} from "../src/agent-tools.mjs";
const connections=[
 {id:"gh-1",provider_id:"github",status:"connected",granted_permissions:["repo.read.public"]},
 {id:"google-1",provider_id:"google-workspace",status:"connected",granted_permissions:["gmail.read","profile.read"]},
 {id:"slack-1",provider_id:"slack",status:"connected",granted_permissions:["channels.read"]},
 {id:"gh-pending",provider_id:"github",status:"pending",granted_permissions:["repo.read.public"]}
];
const toolset=buildAgentToolset({enabledProviders:["github","google-workspace","slack","pubmed","workspace","unknown"],connections});
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_github_get_repository"));
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_google_workspace_search_gmail"));
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_slack_list_channels"));
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_pubmed_search_literature"));
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_workspace_list_workspace_items"));
assert.ok(toolset.tools.some(t=>t.function.name==="albidu_workspace_get_workspace_item"));
assert.equal(toolset.toolMap.albidu_workspace_get_workspace_item.connectionId,null);
const codeOnly=filterAgentToolset(toolset,["workspace","github"]);
assert.ok(codeOnly.tools.some(t=>t.function.name==="albidu_workspace_get_workspace_item"));
assert.ok(codeOnly.tools.some(t=>t.function.name==="albidu_github_get_repository"));
assert.ok(!codeOnly.tools.some(t=>t.function.name.includes("google_workspace")));
assert.ok(!codeOnly.tools.some(t=>t.function.name.includes("slack")));
assert.ok(!codeOnly.tools.some(t=>t.function.name.includes("pubmed")));

assert.ok(!toolset.tools.some(t=>t.function.name==="albidu_google_workspace_list_drive_files"));
assert.equal(toolset.toolMap.albidu_github_get_repository.connectionId,"gh-1");
assert.equal(buildAgentToolset({enabledProviders:["github"],connections:[]}).tools.length,0);
assert.equal(buildAgentToolset({enabledProviders:["github"],connections:[connections[3]]}).tools.length,0);

const calls=[];
const mockRun=async(ai,model,input)=>{
 calls.push(input);
 if(calls.length===1)return {choices:[{message:{content:null,tool_calls:[{id:"call-1",type:"function",function:{name:"albidu_github_get_repository",arguments:'{"owner":"octocat","repo":"hello-world"}'}}]}}]};
 return {choices:[{message:{content:"Depo bilgileri başarıyla okundu.",tool_calls:[]}}]};
};
let invoked=0;
const result=await runAgentToolLoop({
 ai:{},model:"test",input:{messages:[{role:"user",content:"GitHub deposunu incele"}],max_tokens:500},
 toolset,runAIWithRetry:mockRun,
 invoke:async tool=>{invoked++;assert.equal(tool.providerId,"github");assert.equal(tool.toolName,"get_repository");assert.deepEqual(tool.input,{owner:"octocat",repo:"hello-world"});return {name:"hello-world",private:false};}
});
assert.equal(invoked,1);
assert.equal(calls.length,2);
assert.equal(calls[0].tools.length,toolset.tools.length);
assert.equal(calls[1].messages.at(-1).role,"tool");
assert.match(result.choices[0].message.content,/başarıyla okundu/);

const malformedCalls=await runAgentToolLoop({
 ai:{},model:"test",input:{messages:[{role:"user",content:"call"}]},toolset,
 runAIWithRetry:async()=>({choices:[{message:{tool_calls:[{id:"bad",type:"function",function:{name:"albidu_github_get_repository",arguments:'{"owner":"x","repo":"r","danger":true}'}}]}}]}),
 invoke:async()=>{throw new Error("must not execute")}
});
assert.equal(malformedCalls.choices[0].message.tool_calls.length,1);

let count=0;
const limited=await runAgentToolLoop({
 ai:{},model:"test",input:{messages:[{role:"user",content:"many"}]},toolset,maxToolCalls:1,
 runAIWithRetry:async(_ai,_model,input)=>{
  count++;
  if(count===1)return {choices:[{message:{tool_calls:[{id:"a",type:"function",function:{name:"albidu_pubmed_search_literature",arguments:'{"term":"AI"}'}}]}}]};
  if(count===2)return {choices:[{message:{tool_calls:[{id:"b",type:"function",function:{name:"albidu_pubmed_search_literature",arguments:'{"term":"more"}'}}]}}]};
  return {choices:[{message:{content:"Araç sınırına ulaşıldı."}}]};
 },
 invoke:async()=>({ids:["123"]})
});
assert.match(limited.choices[0].message.content,/Araç sınırına ulaşıldı/);
assert.equal(count,3);
let workspaceInvoked=0,workspaceRounds=0;
await runAgentToolLoop({
 ai:{},model:"test",input:{messages:[{role:"user",content:"Kayıtlı projelerimi listele"}]},
 toolset,runAIWithRetry:async(_ai,_model,input)=>{
  workspaceRounds++;
  if(workspaceRounds===1)return {choices:[{message:{tool_calls:[{id:"ws-1",type:"function",function:{name:"albidu_workspace_list_workspace_items",arguments:'{"kind":"projects","limit":10}'}}]}}]};
  return {choices:[{message:{content:"Projeler listelendi."}}]};
 },
 invoke:async tool=>{workspaceInvoked++;assert.equal(tool.providerId,"workspace");assert.equal(tool.toolName,"list_workspace_items");assert.deepEqual(tool.input,{kind:"projects",limit:10});return [{title:"Project A"}];}
});
assert.equal(workspaceInvoked,1);


let fallbackCalls=0;
const textFallback=await runAgentToolLoop({
 ai:{},model:"test",input:{messages:[{role:"user",content:"normal question"}]},toolset,
 runAIWithRetry:async(_ai,_model,input)=>{
  fallbackCalls++;
  if(input.tools)throw new Error("Invalid tool schema for this model");
  return {choices:[{message:{content:"Normal text response."}}]};
 },
 invoke:async()=>{throw new Error("No tool should be called during fallback");}
});
assert.equal(fallbackCalls,2);
assert.match(textFallback.choices[0].message.content,/Normal text response/);

console.log("AI_AGENT_TOOLS_PASSED: explicit provider toggles, connection/permission filtering, schema validation, read-only tool loop and bounded calls.");
