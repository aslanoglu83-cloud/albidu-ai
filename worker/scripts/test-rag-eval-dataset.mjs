import assert from "node:assert/strict";
import {readFile,access} from "node:fs/promises";
const url=new URL("../evals/rag-initial-50.json",import.meta.url);
const data=JSON.parse(await readFile(url,"utf8"));
assert.equal(data.version,"1.1.0");
assert.ok(data.domain.startsWith("AlBiDu AI "));
assert.ok(data.target_user.startsWith("AlBiDu AI "));
assert.equal(data.question_count,50);
assert.equal(data.questions.length,50);
const ids=new Set();
const sources=new Set();
let abstentions=0;
for(const item of data.questions){
 assert.match(item.id,/^RAG-\d{3}$/);
 assert.equal(ids.has(item.id),false,"duplicate case id: "+item.id);ids.add(item.id);
 assert.ok(item.query.length>=12);
 assert.ok(["tr","en"].includes(item.language));
 assert.ok(["beginner","expert"].includes(item.audience));
 assert.ok(Array.isArray(item.expected_sources)&&item.expected_sources.length>0);
 assert.ok(Array.isArray(item.must_include)&&item.must_include.length>0);
 for(const source of item.expected_sources){await access(new URL("../../"+source,import.meta.url));sources.add(source);}
 if(item.abstain)abstentions++;
}
assert.equal(abstentions,2);
assert.equal(ids.size,50);
assert.ok(sources.size>=6,"evaluation should cover at least six distinct source documents");
assert.equal(data.questions.filter(x=>!x.abstain).length,48);
console.log("ALBIDU_RAG_EVAL_DATASET_PASSED: 50 unique cases, 48 answerable and 2 abstention cases; all expected source files exist.");

[executed on device: DESKTOP-UANQ3JH (62d89306-3d35-4567-96f8-aecc1dbafc8a)]