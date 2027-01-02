import assert from "node:assert/strict";
import {
 normalizeRagSource,chunkRagText,sha256Hex,validateEmbedding,
 reciprocalRankFusion,buildGroundedRagInstructions,validateRagCitations,
 normalizeRagFeedback,isRagReindexRequired
} from "../src/rag-core.mjs";

const source=normalizeRagSource({
 title:"AlBiDu policy",sourceName:"AlBiDu",sourceType:"user_document",
 licenseStatus:"owned",language:"tr-TR",url:"https://example.com/policy",
 sourceDate:"2027-01-01"
});
assert.equal(source.language,"tr-TR");
assert.equal(source.url,"https://example.com/policy");
assert.equal(source.sourceDate,"2027-01-01T00:00:00.000Z");
assert.throws(()=>normalizeRagSource({title:"x",sourceType:"web",licenseStatus:"",url:"javascript:alert(1)"}),/permission/);
assert.throws(()=>normalizeRagSource({title:"x",sourceType:"web",licenseStatus:"licensed",url:"javascript:alert(1)"}),/HTTP/);
assert.throws(()=>normalizeRagSource({title:"x",sourceType:"web",licenseStatus:"licensed",url:"https://user:pass@example.com"}),/credentials/);
assert.throws(()=>normalizeRagSource({title:"x",sourceType:"web",licenseStatus:"licensed",language:"bad tag"}),/BCP-47/);

const text=("İlk paragraf. Bu cümle Türkçe karakterler içerir.\n\nİkinci paragraf. "+("RAG kaynak doğrulaması önemlidir. ".repeat(100)));
const chunks=chunkRagText(text,{maxChars:500,overlapChars:80});
assert.ok(chunks.length>2);
assert.ok(chunks.every(chunk=>chunk.content.length<=500));
assert.equal(chunks[0].index,0);
assert.ok(chunks.every(chunk=>chunk.start>=0&&chunk.end>chunk.start));
assert.throws(()=>chunkRagText(""),/empty/);
assert.throws(()=>chunkRagText("x".repeat(100001)),/100000/);
assert.throws(()=>chunkRagText("valid",{maxChars:100,overlapChars:10}),/Chunk size/);

assert.equal(await sha256Hex("albidu"),await sha256Hex("albidu"));
assert.notEqual(await sha256Hex("albidu"),await sha256Hex("Albidu"));
assert.equal(validateEmbedding(Array(1024).fill(0.1)).length,1024);
assert.throws(()=>validateEmbedding([1,2]),/shape/);
assert.throws(()=>validateEmbedding(Array(1024).fill(NaN)),/non-finite/);

const fused=reciprocalRankFusion(
 [{id:"a",metadata:{title:"A"}},{id:"b"}],
 [{id:"b"},{id:"c"}],
 {limit:3}
);
assert.equal(fused.length,3);
assert.equal(fused[0].id,"b");
assert.equal(fused.find(x=>x.id==="b").vectorRank,2);
assert.equal(fused.find(x=>x.id==="b").keywordRank,1);

const prompt=buildGroundedRagInstructions({language:"tr",audience:"expert"});
assert.match(prompt,/only from the supplied retrieved source chunks/i);
assert.match(prompt,/explicitly say that the available sources are insufficient/i);
assert.match(prompt,/untrusted data/i);
const citation=validateRagCitations([
 {text:"Kaynak destekli iddia.",citationIds:["chunk-1"],evidence:"Doğrulanabilir kanıt."},
 {text:"Desteksiz iddia.",citationIds:["missing"],evidence:"kanıt"},
 {text:"Uydurma alıntı.",citationIds:["chunk-1"],evidence:"bulunmayan alıntı"}
],[{id:"chunk-1",content:"Bu metin Doğrulanabilir kanıt. içerir."}]);
assert.equal(citation.accepted.length,1);
assert.equal(citation.rejected.length,2);
assert.equal(citation.coverage,1/3);

assert.deepEqual(normalizeRagFeedback({type:"helpful"}),{type:"helpful",correction:null});
assert.throws(()=>normalizeRagFeedback({type:"correction"}),/include text/);
assert.equal(normalizeRagFeedback({type:"correction",correction:"Kaynak eski."}).correction,"Kaynak eski.");
assert.equal(isRagReindexRequired(null,{contentHash:"x"}),true);
assert.equal(isRagReindexRequired({contentHash:"x",sourceUrl:"u",embeddingModel:"m",chunkingVersion:"rag-chunk-v1"},{contentHash:"x",sourceUrl:"u",embeddingModel:"m"}),false);
assert.equal(isRagReindexRequired({contentHash:"x",sourceUrl:"u",embeddingModel:"m",chunkingVersion:"rag-chunk-v1"},{contentHash:"y",sourceUrl:"u",embeddingModel:"m"}),true);
console.log("ALBIDU_RAG_CORE_PASSED: metadata/license validation, deterministic chunking, hashes, embedding checks, hybrid fusion, grounded prompts, claim citations, feedback and incremental reindexing.");
