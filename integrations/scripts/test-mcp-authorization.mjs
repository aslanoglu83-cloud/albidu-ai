import assert from "node:assert/strict";
import {authorizeMcpToolInvocation,resolveMcpPermissionId} from "../src/mcp-authorization.mjs";

const userId="user-123";
const connection={id:"conn-1",user_id:userId,provider_id:"custom-mcp",status:"connected",manifest_id:"research-tools"};
const approvedManifest={id:"research-tools",status:"approved",reviewed_by_admin:true,tools:[{name:"search_records"}]};
const permissionId="mcp:research-tools:search_records";
const userGrant={user_id:userId,connection_id:"conn-1",permission_id:permissionId,status:"granted"};
const limitCalls=[];
const rateLimit=async(input)=>{limitCalls.push(input);return true;};

assert.equal(resolveMcpPermissionId("research-tools","search_records"),permissionId);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection:{...connection,user_id:"other"},approvedManifest,toolName:"search_records",userGrant,rateLimit}),/does not belong/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection:{...connection,manifest_id:"different-server"},approvedManifest,toolName:"search_records",userGrant,rateLimit}),/not bound to the approved manifest/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection:{...connection,manifest_id:null},approvedManifest,toolName:"search_records",userGrant,rateLimit}),/not bound to the approved manifest/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest:{...approvedManifest,status:"pending"},toolName:"search_records",userGrant,rateLimit}),/not been approved/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"admin_delete",userGrant,rateLimit}),/not present/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"search_records",userGrant:{...userGrant,status:"revoked"},rateLimit}),/has not granted/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"search_records",userGrant}),/rate limiter is unavailable/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"search_records",userGrant,rateLimit:async({scope})=>scope!=="user"}),/user rate limit/);
await assert.rejects(()=>authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"search_records",userGrant,rateLimit:async({scope})=>scope!=="tool"}),/tool rate limit/);
limitCalls.length=0;
const result=await authorizeMcpToolInvocation({userId,connection,approvedManifest,toolName:"search_records",userGrant,rateLimit});
assert.equal(result.permissionId,permissionId);
assert.equal(limitCalls.length,2);
assert.deepEqual(limitCalls.map(x=>x.scope),["user","tool"]);
assert.throws(()=>resolveMcpPermissionId("bad/id","search_records"),/invalid component/);
console.log("MCP authorization policy tests passed.");
