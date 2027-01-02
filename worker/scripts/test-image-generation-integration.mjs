import assert from "node:assert/strict";
import Worker from "../src/index.js";

class FakeD1 {
  constructor() { this.rows = new Map(); }
  async batch(items) { assert.equal(items.length, 2); return [{success:true},{success:true}]; }
  prepare(sql) {
    return { sql, bind: (...args) => ({
      first: async () => {
        if (sql.includes("INSERT INTO usage_events")) {
          const [id,userId,date,type,createdAt,u2,d2,t2,cutoff,limit] = args;
          const used = [...this.rows.values()].filter(x => x.userId===u2 && x.date===d2 && x.type===t2 &&
            (x.status==="charged" || (x.status==="reserved" && x.createdAt>=cutoff))).length;
          if (used >= limit) return null;
          this.rows.set(id,{id,userId,date,type,status:"reserved",createdAt});
          return {id};
        }
        if (sql.includes("SELECT COUNT(*) AS used")) {
          const [userId,date,type,cutoff] = args;
          return {used:[...this.rows.values()].filter(x=>x.userId===userId&&x.date===date&&x.type===type&&
            (x.status==="charged"||(x.status==="reserved"&&x.createdAt>=cutoff))).length};
        }
        throw new Error("Unexpected D1 first query: "+sql);
      },
      run: async () => {
        const [id,userId] = args, row=this.rows.get(id);
        if (!row || row.userId!==userId || row.status!=="reserved") return {meta:{changes:0}};
        if (sql.startsWith("UPDATE")) row.status="charged";
        else this.rows.delete(id);
        return {meta:{changes:1}};
      }
    })};
  }
}
const originalFetch=globalThis.fetch;
const user={id:"11111111-1111-4111-8111-111111111111",email:"member@example.com",app_metadata:{}};
globalThis.fetch=async (url,init) => {
  if (String(url).endsWith("/auth/v1/user")) return new Response(JSON.stringify(user),{status:200,headers:{"Content-Type":"application/json"}});
  return originalFetch(url,init);
};
const db=new FakeD1();
let aiCalls=0, rateAllowed=true, aiFails=false;
const env={
  SUPABASE_URL:"https://unit-test.supabase.co",
  SUPABASE_PUBLISHABLE_KEY:"test-public-key",
  ADMIN_EMAIL:"admin@example.com",
  DB:db,
  AI:{run:async(model,input)=>{
    aiCalls++;
    assert.equal(model,"@cf/black-forest-labs/flux-1-schnell");
    assert.equal(input.steps,4);
    assert.ok(input.prompt.length>=8);
    if(aiFails) throw new Error("mock provider failure");
    return {image:"A".repeat(180)};
  }},
  INTEGRATION_RATE_LIMITER:{limit:async()=>({success:rateAllowed})}
};
async function call(body,token="test-token") {
  const request=new Request("https://worker.test/",{
    method:"POST",
    headers:token?{Authorization:"Bearer "+token,"Content-Type":"application/json"}:{"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  const response=await Worker.fetch(request,env,{});
  return {status:response.status,body:await response.json()};
}
try {
  const noAuth=await call({action:"image.generate",prompt:"A quiet mountain lake"},null);
  assert.equal(noAuth.status,401,"unauthenticated generation must be rejected");
  assert.equal(aiCalls,0);

  const success=await call({action:"image.generate",prompt:"A quiet mountain lake at sunrise"});
  assert.equal(success.status,200);
  assert.equal(success.body.success,true);
  assert.equal(success.body.mimeType,"image/jpeg");
  assert.equal(success.body.quota.used,1);
  assert.equal(success.body.quota.remaining,1);
  assert.equal(aiCalls,1);
  assert.equal([...db.rows.values()].filter(x=>x.status==="charged"&&x.type==="image").length,1);

  aiFails=true;
  const failed=await call({action:"image.generate",prompt:"A detailed watercolor forest"});
  assert.equal(failed.status,502,"provider failures must be surfaced");
  assert.match(failed.body.error,/kota hakkınız geri bırakıldı/i);
  assert.equal([...db.rows.values()].filter(x=>x.status==="reserved"&&x.type==="image").length,0,
    "failed generation must release its reservation");
  aiFails=false;

  const second=await call({action:"image.generate",prompt:"A red vintage bicycle in a studio"});
  assert.equal(second.status,200,"released reservation must make quota available");
  const blocked=await call({action:"image.generate",prompt:"A snowy cabin in the woods"});
  assert.equal(blocked.status,429);
  assert.equal(blocked.body.code,"IMAGE_QUOTA_REACHED");

  rateAllowed=false;
  const rateLimited=await call({action:"image.generate",prompt:"A lighthouse on a cliff"});
  assert.equal(rateLimited.status,429);
  assert.equal(rateLimited.body.error.includes("Çok sık"),true);
  assert.equal(aiCalls,3,"rate limited and quota blocked requests must not call AI");

  const before=aiCalls;
  const short=await call({action:"image.generate",prompt:"tiny"});
  assert.equal(short.status,400);
  assert.equal(aiCalls,before);

  // Prime entitlement must receive its own higher daily image quota (10 vs Free 2).
  user.id = "22222222-2222-4222-8222-222222222222";
  user.app_metadata = {
    plan: "prime",
    subscription_status: "active",
    current_period_end: "2099-12-31T23:59:59.000Z"
  };
  rateAllowed = true;
  for (let i = 0; i < 10; i++) {
    const primeImage = await call({action:"image.generate",prompt:"Prime quota verification image number " + (i + 1)});
    assert.equal(primeImage.status,200,"active Prime user should be allowed through image " + (i + 1));
    assert.equal(primeImage.body.quota.limit,10);
    assert.equal(primeImage.body.quota.used,i + 1);
  }
  const primeBlocked = await call({action:"image.generate",prompt:"Prime eleventh image quota check"});
  assert.equal(primeBlocked.status,429,"Prime must be blocked after its 10-image daily limit");
  assert.equal(primeBlocked.body.code,"IMAGE_QUOTA_REACHED");
  assert.equal(primeBlocked.body.limit,10);
  assert.equal(aiCalls,before + 10,"Prime quota must block the eleventh inference");

  console.log("IMAGE_GENERATION_INTEGRATION_PASSED: auth, success, Free quota 2, Prime quota 10, rollback, rate limit, prompt validation");
} finally {
  globalThis.fetch=originalFetch;
}
