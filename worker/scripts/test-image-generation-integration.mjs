import assert from "node:assert/strict";
import Worker from "../src/index.js";

class FakeD1 {
  constructor() { this.rows = new Map(); this.failRelease = false; }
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
        if (this.failRelease && !sql.startsWith("UPDATE")) return {meta:{changes:0}};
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
let aiCalls=0, rateAllowed=true, aiFails=false, aiFailOnce=false, aiFailWithInternalCode=null;
const env={
  SUPABASE_URL:"https://unit-test.supabase.co",
  SUPABASE_PUBLISHABLE_KEY:"test-public-key",
  ADMIN_EMAIL:"admin@example.com",
  DB:db,
  AI:{run:async(model,input)=>{
    aiCalls++;
    assert.ok(input.prompt === undefined || input.prompt.length>=8);
    if (input.multipart) {
      assert.equal(model,"@cf/black-forest-labs/flux-2-klein-9b");
      const multipartResponse = new Response(input.multipart.body,{headers:{"Content-Type":input.multipart.contentType}});
      const form = await multipartResponse.formData();
      assert.equal(form.get("prompt").length>=8,true);
      const imageKeys = [...form.keys()].filter(key => /^input_image_\d+$/.test(key)).sort();
      assert.ok(imageKeys.length >= 2 && imageKeys.length <= 4, "two to four image references should be sent");
      assert.match(form.get("prompt"), /person 1 and person 2|two distinct people/i);
      assert.match(form.get("prompt"), /Identity continuity is more important/i);
      assert.match(form.get("prompt"), /Do not beautify, de-age, stylize/i);
      assert.match(form.get("prompt"), /Create this requested scene/i);
      if (imageKeys.length === 2) {
        assert.match(form.get("prompt"), /Image 0 is person 1.s full\/context reference/);
        assert.match(form.get("prompt"), /Image 1 is person 2.s full\/context reference/);
      } else if (imageKeys.length === 3) {
        assert.match(form.get("prompt"), /Image 0 is the authoritative close-up facial identity reference for person 1/);
        assert.match(form.get("prompt"), /Image 1 is person 1.s full\/context reference/);
        assert.match(form.get("prompt"), /Image 2 is person 2.s full\/context reference/);
      } else {
        assert.match(form.get("prompt"), /Image 0 is the authoritative close-up facial identity reference for person 1/);
        assert.match(form.get("prompt"), /Image 1 is the authoritative close-up facial identity reference for person 2/);
        assert.match(form.get("prompt"), /Image 2 is person 1.s full\/context reference/);
        assert.match(form.get("prompt"), /Image 3 is person 2.s full\/context reference/);
      }
      for (const key of imageKeys) assert.equal(form.get(key)?.type,"image/jpeg");
    } else {
      assert.equal(model,"@cf/black-forest-labs/flux-1-schnell");
      assert.equal(input.steps,4);
    }
    if(aiFailWithInternalCode) {
      const failure = aiFailWithInternalCode;
      aiFailWithInternalCode = null;
      const messages = {
        "3040":"Capacity temporarily exceeded, please try again.",
        "3036":"You have used up your daily free allocation of 10,000 neurons.",
        "4006":"You have used up your daily free allocation of 10,000 neurons.",
        "5007":"No such model or task."
      };
      throw {errors:[{code:Number(failure),message:messages[failure]}]};
    }
    if(aiFailOnce) {
      aiFailOnce=false;
      throw {errors:[{code:"MODEL_UNAVAILABLE",message:"Service temporarily unavailable",status:503}]};
    }
    if(aiFails) { const error = new Error("mock provider failure"); error.status = 503; error.code = "MODEL_UNAVAILABLE"; throw error; }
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
  assert.match(failed.body.error,/AlBiDu görsel kotası iade edildi/i);
  assert.equal(failed.body.code,"IMAGE_GENERATION_FAILED");
  assert.match(failed.body.diagnosticId,/^[0-9a-f-]{36}$/i);
  assert.equal(failed.body.providerStatus,503);
  assert.equal(failed.body.providerCode,"MODEL_UNAVAILABLE");
  assert.equal(failed.body.diagnosticClass,"provider_unavailable");
  assert.equal(failed.body.quotaRestored,true,"successful reservation release must be reported");
  assert.equal([...db.rows.values()].filter(x=>x.status==="reserved"&&x.type==="image").length,0,
    "failed generation must release its reservation");

  // A release operation that reports zero changes must never be described as a refund.
  db.failRelease=true;
  const refundNotConfirmed=await call({action:"image.generate",prompt:"A detailed watercolor mountain"});
  assert.equal(refundNotConfirmed.status,502);
  assert.equal(refundNotConfirmed.body.quotaRestored,false);
  assert.match(refundNotConfirmed.body.error,/iadesi doğrulanamadı/i);
  db.failRelease=false;
  for (const [id,row] of db.rows) if(row.status==="reserved"&&row.type==="image") db.rows.delete(id);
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
  assert.equal(aiCalls,6,"each provider failure gets one bounded retry; rate limited and quota blocked requests must not call AI");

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
  const jpegBytes = Uint8Array.from([
    0xff,0xd8,0xff,0xc0,0x00,0x11,0x08,0x00,0x01,0x00,0x01,0x03,
    0x01,0x11,0x00,0x02,0x11,0x00,0x03,0x11,0x00,
    ...Array(100).fill(0),0xff,0xd9
  ]);
  const referencePhoto = "data:image/jpeg;base64," + Buffer.from(jpegBytes).toString("base64");
  const beforeTransientRetry=aiCalls;
  const chargedBeforeTransientRetry=[...db.rows.values()].filter(x=>x.status==="charged"&&x.type==="image").length;
  aiFailOnce=true;
  const multiReference = await call({
    action:"image.generate",
    prompt:"Combine both people in a cinematic beach portrait at sunset",
    referenceImages:[referencePhoto,referencePhoto]
  });
  assert.equal(multiReference.status,200,"two reference photos should succeed after a transient nested provider error");
  assert.equal(aiCalls,beforeTransientRetry+2,"nested 503 provider errors must retry exactly once with a fresh multipart body");
  assert.equal(multiReference.body.quota.used,1,"a successful retry must charge exactly one image quota unit");
  assert.equal([...db.rows.values()].filter(x=>x.status==="charged"&&x.type==="image").length,chargedBeforeTransientRetry+1,
    "successful retry must commit one quota reservation only");
  const fourReferences = await call({
    action:"image.generate",
    prompt:"Keep both people recognizable in a cinematic beach portrait at sunset",
    referenceImages:[referencePhoto,referencePhoto,referencePhoto,referencePhoto]
  });
  assert.equal(fourReferences.status,200,"four reference photos with two optional face close-ups should be accepted");
  assert.equal(fourReferences.body.quota.used,2);
  const threeReferences = await call({
    action:"image.generate",
    prompt:"Keep both people recognizable with a close-up for the first person",
    referenceImages:[referencePhoto,referencePhoto,referencePhoto]
  });
  assert.equal(threeReferences.status,200,"three reference photos with one face close-up should be accepted");
  assert.equal(threeReferences.body.quota.used,3);
  for (let i = 0; i < 7; i++) {
    const primeImage = await call({action:"image.generate",prompt:"Prime quota verification image number " + (i + 4)});
    assert.equal(primeImage.status,200,"active Prime user should be allowed through image " + (i + 4));
    assert.equal(primeImage.body.quota.limit,10);
    assert.equal(primeImage.body.quota.used,i + 4);
  }
  const tooManyReferences = await call({action:"image.generate",prompt:"A cinematic image using too many references",referenceImages:[referencePhoto,referencePhoto,referencePhoto,referencePhoto,referencePhoto]});
  assert.equal(tooManyReferences.status,400,"more than four reference photos must be rejected");
  const primeBlocked = await call({action:"image.generate",prompt:"Prime eleventh image quota check"});
  assert.equal(primeBlocked.status,429,"Prime must be blocked after its 10-image daily limit");
  assert.equal(primeBlocked.body.code,"IMAGE_QUOTA_REACHED");
  assert.equal(primeBlocked.body.limit,10);
  assert.equal(aiCalls,before + 11,"Prime quota must block the eleventh inference; the transient reference request uses one retry");

  // Cloudflare Workers AI numeric internal codes: capacity is retryable; daily allocation exhaustion is not.
  user.id = "33333333-3333-4333-8333-333333333333";
  const beforeCapacityRetry = aiCalls;
  aiFailWithInternalCode = "3040";
  const capacityRecovered = await call({action:"image.generate",prompt:"A lighthouse above a quiet sea at dawn"});
  assert.equal(capacityRecovered.status,200,"Workers AI 3040 capacity errors should retry once and recover");
  assert.equal(aiCalls,beforeCapacityRetry+2,"numeric 3040 capacity errors should be retried exactly once");
  assert.equal(capacityRecovered.body.quota.used,1,"a recovered capacity retry must charge only one image");

  const beforeDailyLimit = aiCalls;
  aiFailWithInternalCode = "3036";
  const providerDailyLimit = await call({action:"image.generate",prompt:"A quiet forest under morning mist"});
  assert.equal(providerDailyLimit.status,502,"Workers AI daily allocation exhaustion should be reported");
  assert.equal(aiCalls,beforeDailyLimit+1,"numeric 3036 daily allocation exhaustion must not be retried");
  assert.equal(providerDailyLimit.body.providerStatus,429,"numeric 3036 should map to HTTP 429");
  assert.equal(providerDailyLimit.body.providerCode,"3036");
  assert.equal(providerDailyLimit.body.diagnosticClass,"provider_quota_exhausted");
  assert.equal(providerDailyLimit.body.quotaRestored,true);

  const beforeCode4006 = aiCalls;
  aiFailWithInternalCode = "4006";
  const providerCode4006 = await call({action:"image.generate",prompt:"A warm sunrise over a calm sea"});
  assert.equal(providerCode4006.status,502,"Workers AI 4006 daily free allocation exhaustion should be reported");
  assert.equal(aiCalls,beforeCode4006+1,"numeric 4006 daily allocation exhaustion must never be retried");
  assert.equal(providerCode4006.body.providerStatus,429,"numeric 4006 should map to HTTP 429");
  assert.equal(providerCode4006.body.providerCode,"4006");
  assert.equal(providerCode4006.body.diagnosticClass,"provider_quota_exhausted");
  assert.match(providerCode4006.body.error,/sağlayıcısının günlük ücretsiz kullanım sınırı doldu/i);
  assert.equal(providerCode4006.body.quotaRestored,true,"failed image must release the user's AlBiDu quota reservation");

  const beforeUnknownModel = aiCalls;
  aiFailWithInternalCode = "5007";
  const unknownModel = await call({action:"image.generate",prompt:"A cabin in a snowy pine forest"});
  assert.equal(unknownModel.status,502);
  assert.equal(aiCalls,beforeUnknownModel+1,"numeric 5007 unknown-model errors must not be retried");
  assert.equal(unknownModel.body.providerStatus,400);
  assert.equal(unknownModel.body.diagnosticClass,"model_not_found");
  assert.equal(unknownModel.body.quotaRestored,true);

  // Administrators bypass the AlBiDu daily image quota entirely, including DB quota storage.
  // Provider-level Workers AI limits and the per-minute abuse limiter remain active.
  user.email = "admin@example.com";
  user.app_metadata = {};
  env.DB = null;
  const adminImageOne = await call({action:"image.generate",prompt:"Admin unlimited image test one"});
  const adminImageTwo = await call({action:"image.generate",prompt:"Admin unlimited image test two"});
  assert.equal(adminImageOne.status,200,"admin image generation must not require the app quota database");
  assert.equal(adminImageTwo.status,200,"admin must not be blocked by the Free/Prime daily app quota");
  assert.equal(adminImageOne.body.quotaMode,"admin_unlimited");
  assert.equal(adminImageOne.body.quota.unlimited,true);
  assert.equal(adminImageTwo.body.quota.unlimited,true);

  // Admin image access bypasses the app-level per-minute limiter as well.
  // Provider-side Cloudflare allocation and throttling remain authoritative.
  env.INTEGRATION_RATE_LIMITER = null;
  const adminWithoutAppLimiter = await call({action:"image.generate",prompt:"Admin unlimited image without app limiter"});
  assert.equal(adminWithoutAppLimiter.status,200,"admin generation must not depend on the app image limiter");
  assert.equal(adminWithoutAppLimiter.body.quota.unlimited,true);
  aiFails = true;
  const adminProviderFailure = await call({action:"image.generate",prompt:"Admin provider failure classification"});
  assert.equal(adminProviderFailure.status,502);
  assert.equal(adminProviderFailure.body.quotaMode,"admin_unlimited");
  assert.equal(adminProviderFailure.body.quotaRestored,null,"admin has no app quota reservation to refund");
  assert.match(adminProviderFailure.body.error,/Yönetici hesabında AlBiDu günlük görsel kotası uygulanmadı/);
  aiFails = false;

  console.log("IMAGE_GENERATION_INTEGRATION_PASSED: auth, admin unlimited app quota, provider failures, two/four-photo reference generation, Free quota 2, Prime quota 10, rollback, rate limit, validation");
} finally {
  globalThis.fetch=originalFetch;
}
