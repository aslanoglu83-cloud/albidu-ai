import assert from "node:assert/strict";
import {publishSite,unpublishSite,listPublishedSites,getPublishedSiteBySlug,listPublishedSiteVersions,restorePublishedSiteVersion} from "../src/published-sites.mjs";
import worker from "../src/index.js";
const A="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",B="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",P="11111111-1111-4111-8111-111111111111";
class FakeD1{
 sites=[];versions=[];batches=0;
 async batch(stmts){this.batches++;if(this.batches===1)return[];const [h,u]=stmts,[pid,uid]=h.args;const old=this.sites.find(x=>x.project_id===pid&&x.user_id===uid);if(old)this.versions.push({...old,created_at:old.updated_at});const [id,owner,slug,title,html,css,js,created,updated]=u.args;let row=this.sites.find(x=>x.project_id===id);if(row&&row.user_id!==owner)return[{meta:{changes:0}},{meta:{changes:0}}];if(row)Object.assign(row,{title,html,css,js,version:row.version+1,status:"published",updated_at:updated});else{row={project_id:id,user_id:owner,slug,title,html,css,js,version:1,status:"published",created_at:created,updated_at:updated};this.sites.push(row);}return[{meta:{changes:old?1:0}},{meta:{changes:1}}];}
 prepare(sql){const db=this;return{bind(...args){return{args,async all(){
  if(sql.includes("WHERE project_id=? AND user_id=?")&&sql.includes("SELECT project_id AS projectId")){const x=db.sites.find(v=>v.project_id===args[0]&&v.user_id===args[1]);return{results:x?[{projectId:x.project_id,slug:x.slug,title:x.title,version:x.version,status:x.status,createdAt:x.created_at,updatedAt:x.updated_at}]:[]};}
  if(sql.includes("FROM published_sites WHERE user_id=?"))return{results:db.sites.filter(x=>x.user_id===args[0]).map(x=>({projectId:x.project_id,slug:x.slug,title:x.title,version:x.version,status:x.status,createdAt:x.created_at,updatedAt:x.updated_at}))};
  if(sql.includes("FROM published_sites WHERE slug=?"))return{results:db.sites.filter(x=>x.slug===args[0]&&x.status==="published").map(({slug,title,html,css,js,version,updated_at})=>({slug,title,html,css,js,version,updatedAt:updated_at}))};
  if(sql.includes("FROM published_site_versions")){const [id,user,a3,a4]=args;if(sql.includes("SELECT title,html,css,js")){const rows=db.versions.filter(x=>x.project_id===id&&x.user_id===user&&x.version===a3).map(x=>({version:x.version,title:x.title,html:x.html,css:x.css,js:x.js,createdAt:x.created_at}));return{results:rows};}const rows=db.versions.filter(x=>x.project_id===id&&x.user_id===user).map(x=>({version:x.version,title:x.title,createdAt:x.created_at}));const current=db.sites.find(x=>x.project_id===a3&&x.user_id===a4);if(current)rows.push({version:current.version,title:current.title,createdAt:current.updated_at});return{results:rows.sort((a,b)=>b.version-a.version)};}
  throw Error("Unexpected query "+sql);
 },async run(){if(sql.includes("UPDATE published_sites")){const [date,id,user]=args,x=db.sites.find(v=>v.project_id===id&&v.user_id===user&&v.status==="published");if(!x)return{meta:{changes:0}};x.status="unpublished";x.updated_at=date;return{meta:{changes:1}};}throw Error("Unexpected run "+sql);}};}};}
}
const db=new FakeD1();
const one=await publishSite(db,{userId:A,project:{projectId:P,title:"Site",html:"<h1>one</h1>",css:"",js:""}});
assert.equal(one.version,1);assert.match(one.slug,/^[a-f0-9]{24}$/);
assert.equal((await getPublishedSiteBySlug(db,one.slug)).html,"<h1>one</h1>");
const two=await publishSite(db,{userId:A,project:{projectId:P,title:"Site v2",html:"<h1>two</h1>",css:"",js:""}});
assert.equal(two.version,2);assert.equal(two.slug,one.slug);
assert.equal((await listPublishedSiteVersions(db,{userId:A,projectId:P})).length,2);
assert.equal((await listPublishedSites(db,{userId:B})).length,0);
await assert.rejects(publishSite(db,{userId:B,project:{projectId:P,title:"Takeover",html:"<h1>x</h1>"}}),/ownership conflict/);
assert.equal(await unpublishSite(db,{userId:B,projectId:P}),false);
assert.equal(await unpublishSite(db,{userId:A,projectId:P}),true);
assert.equal(await getPublishedSiteBySlug(db,one.slug),null);
const restored=await restorePublishedSiteVersion(db,{userId:A,projectId:P,version:1});
assert.equal(restored.version,3);assert.equal((await getPublishedSiteBySlug(db,one.slug)).html,"<h1>one</h1>");
const publicResponse=await worker.fetch(new Request("https://worker.test/p/"+one.slug),{DB:db},{});
assert.equal(publicResponse.status,200);
assert.match(publicResponse.headers.get("content-type"),/text\/html/);
const csp=publicResponse.headers.get("content-security-policy")||"";
assert.match(csp,/sandbox allow-scripts/);
assert.match(csp,/connect-src 'none'/);
assert.doesNotMatch(csp,/allow-same-origin/);
assert.equal(publicResponse.headers.get("cache-control"),"no-store");
assert.match(await publicResponse.text(),/<h1>one<\/h1>/);
const headResponse=await worker.fetch(new Request("https://worker.test/p/"+one.slug,{method:"HEAD"}),{DB:db},{});
assert.equal(headResponse.status,200);
assert.equal(await headResponse.text(),"");

await assert.rejects(publishSite(db,{userId:A,project:{projectId:P,title:"Large",html:"x".repeat(160001)}}),/160 KB/);
await assert.rejects(listPublishedSites(db,{userId:"invalid"}),/Valid user ID/);
console.log("PUBLISHED_SITES_TESTS_PASSED");
