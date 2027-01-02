import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import worker from "../src/index.js";

const notices = readFileSync(new URL("../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
assert.match(notices,/Gemma 4 26B A4B Instruct/);
assert.match(notices,/Apache License 2.0/);
assert.match(notices,/IMAGE_ANALYSIS_ENABLED=true/);

const originalFetch = globalThis.fetch;
const adminId = "11111111-1111-4111-8111-111111111111";
const calls = [];

function makeJpeg(width = 640, height = 480) {
  const bytes = new Uint8Array(128);
  bytes.set([0xff,0xd8,0xff,0xc0,0x00,0x11,0x08,(height>>8)&255,height&255,(width>>8)&255,width&255],0);
  bytes[127] = 0xff;
  return "data:image/jpeg;base64," + btoa(String.fromCharCode(...bytes));
}
function json(data,status=200) {
  return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
}
async function invoke(payload, options = {}) {
  calls.length = 0;
  const env = {
    SUPABASE_URL:"https://test-project.supabase.co",
    SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",
    ADMIN_EMAIL:"owner@example.test",
    IMAGE_ANALYSIS_ENABLED:options.enabled === true ? "true" : "false",
    AI:{run:async(model,input)=>{
      calls.push({model,input});
      if(options.aiError) throw new Error("temporary model capacity");
      return {response:"Fotoğrafta okunabilir bir başlık ve üç satırlık metin bulunuyor."};
    }}
  };
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if(url.pathname === "/auth/v1/user") {
      return json({id:adminId,email:"owner@example.test",app_metadata:{role:"admin"}});
    }
    return json({message:"Unexpected request"},500);
  };
  try {
    return await worker.fetch(new Request("https://worker.test/",{
      method:"POST",
      headers:{Authorization:"Bearer test-token","Content-Type":"application/json"},
      body:JSON.stringify({action:"image.analyze",...payload})
    }),env,{});
  } finally {
    globalThis.fetch = originalFetch;
  }
}

try {
  const image = makeJpeg();
  let response = await invoke({prompt:"Fotoğraftaki yazıları oku ve özetle.",images:[image]},{enabled:true});
  assert.equal(response.status,200);
  let result = await response.json();
  assert.equal(result.success,true);
  assert.match(result.analysis,/başlık/);
  assert.equal(result.imageCount,1);
  assert.equal(result.quotaMode,"admin_unlimited");
  assert.equal(calls.length,1);
  assert.equal(calls[0].model,"@cf/google/gemma-4-26b-a4b-it");
  assert.deepEqual(calls[0].input.messages[1].content[1],{type:"image_url",image_url:{url:image}});
  assert.equal(calls[0].input.max_completion_tokens,1400);
  assert.equal(calls[0].input.chat_template_kwargs.enable_thinking,false);

  response = await invoke({prompt:"",images:[image]},{enabled:false});
  assert.equal(response.status,503);
  assert.equal((await response.json()).code,"IMAGE_ANALYSIS_NOT_CONFIGURED");
  assert.equal(calls.length,0,"model must not be called until the owner explicitly enables image analysis");

  response = await invoke({prompt:"İncele",images:["https://example.com/photo.jpg"]},{enabled:true});
  assert.equal(response.status,400);
  assert.equal((await response.json()).code,"IMAGE_ANALYSIS_IMAGE_FORMAT_INVALID");
  assert.equal(calls.length,0);

  response = await invoke({prompt:"İncele",images:[]},{enabled:true});
  assert.equal(response.status,400);
  assert.equal((await response.json()).code,"IMAGE_ANALYSIS_IMAGE_COUNT_INVALID");

  response = await invoke({prompt:"İncele",images:[image,image,image,image,image]},{enabled:true});
  assert.equal(response.status,400);
  assert.equal((await response.json()).code,"IMAGE_ANALYSIS_IMAGE_COUNT_INVALID");

  response = await invoke({prompt:"İncele",images:[image]},{enabled:true,aiError:true});
  assert.equal(response.status,502);
  assert.equal((await response.json()).code,"IMAGE_ANALYSIS_FAILED");

  console.log("IMAGE_ANALYSIS_RUNTIME_TESTS_PASSED");
} finally {
  globalThis.fetch = originalFetch;
}
