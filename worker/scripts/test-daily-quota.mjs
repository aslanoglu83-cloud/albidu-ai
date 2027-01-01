import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reserveDailyUsage,commitDailyUsage,releaseDailyUsage} from "../src/daily-quota.mjs";
class FakeD1{
 constructor(){this.rows=new Map();this.schemaExecs=0;}
 async batch(statements){
  assert.equal(statements.length,2);
  assert.match(statements[0].sql,/CREATE TABLE IF NOT EXISTS usage_events/);
  assert.match(statements[1].sql,/CREATE INDEX IF NOT EXISTS usage_events_user_day_type_idx/);
  this.schemaExecs++;
  return [{success:true},{success:true}];
 }
 prepare(sql){return{sql,bind:(...a)=>({
  first:async()=>{
   if(sql.includes("INSERT INTO usage_events")){
    const[id,u,d,type,n,u2,d2,type2,c,l]=a;
    const used=[...this.rows.values()].filter(x=>x.userId===u2&&x.date===d2&&x.usageType===type2&&(x.status==="charged"||(x.status==="reserved"&&x.createdAt>=c))).length;
    if(used>=l)return null;this.rows.set(id,{id,userId:u,date:d,usageType:type,status:"reserved",createdAt:n});return{id};
   }
   if(sql.includes("SELECT COUNT(*) AS used")){const[u,d,type,c]=a;return{used:[...this.rows.values()].filter(x=>x.userId===u&&x.date===d&&x.usageType===type&&(x.status==="charged"||(x.status==="reserved"&&x.createdAt>=c))).length};}
   throw Error("Unexpected query");
  },
  run:async()=>{
   const[id,u]=a,row=this.rows.get(id);
   if(!row||row.userId!==u||row.status!=="reserved")return{meta:{changes:0}};
   if(sql.startsWith("UPDATE"))row.status="charged";else this.rows.delete(id);
   return{meta:{changes:1}};
  }
 })};}
}
const db=new FakeD1(),base={userId:"u1",timeZone:"Europe/Istanbul",limit:2,now:Date.UTC(2027,0,1,12)};
const a=await reserveDailyUsage(db,{...base,reservationId:"a"});assert.equal(a.allowed,true);assert.equal(a.used,1);assert.equal(db.schemaExecs,1);
const b=await reserveDailyUsage(db,{...base,reservationId:"b"});assert.equal(b.allowed,true);assert.equal(b.used,2);assert.equal(db.schemaExecs,1);
const c=await reserveDailyUsage(db,{...base,reservationId:"c"});assert.equal(c.allowed,false);assert.equal(c.used,2);
await commitDailyUsage(db,{id:"a",userId:"u1"});assert.equal(db.rows.get("a").status,"charged");
await releaseDailyUsage(db,{id:"b",userId:"u1"});assert.equal(db.rows.has("b"),false);
const d=await reserveDailyUsage(db,{...base,reservationId:"d"});assert.equal(d.allowed,true);assert.equal(d.used,2);
const other=await reserveDailyUsage(db,{...base,userId:"u2",reservationId:"other"});assert.equal(other.allowed,true);
const tomorrow=await reserveDailyUsage(db,{...base,now:Date.UTC(2027,0,2,12),reservationId:"tomorrow"});assert.equal(tomorrow.allowed,true);
await assert.rejects(()=>reserveDailyUsage(db,{...base,timeZone:"Not/A_Timezone",reservationId:"bad"}));
const imageA=await reserveDailyUsage(db,{...base,usageType:"image",limit:1,reservationId:"image-a"});assert.equal(imageA.allowed,true);assert.equal(imageA.used,1);
const imageB=await reserveDailyUsage(db,{...base,usageType:"image",limit:1,reservationId:"image-b"});assert.equal(imageB.allowed,false);assert.equal(imageB.used,1);
const chatAfterImage=await reserveDailyUsage(db,{...base,usageType:"chat",limit:3,reservationId:"chat-after-image"});assert.equal(chatAfterImage.allowed,true);
await assert.rejects(()=>reserveDailyUsage(db,{...base,usageType:"video",reservationId:"bad-type"}));
const src=readFileSync(new URL("../src/daily-quota.mjs",import.meta.url),"utf8");
assert.match(src,/INSERT INTO usage_events[\s\S]*?RETURNING id/);assert.match(src,/created_at >= \?/);
console.log("Daily chat/image quota reservations and lazy D1 schema: assertions passed.");
