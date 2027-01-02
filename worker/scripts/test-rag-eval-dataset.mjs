import assert from "node:assert/strict";
import {readFile,access} from "node:fs/promises";
const url=new URL("../evals/rag-initial-20.json",import.meta.url);
const data=JSON.parse(await readFile(url,"utf8"));
assert.equal(data.version,"1.0.0");
assert.equal(data.domain,"AlBiDu AI ürün, güvenlik, entegrasyon ve operasyon dokümantasyonu");
assert.equal(data.target_user,"AlBiDu AI ürün yöneticisi ve kurum içi teknik/operasyon sorumlusu; sonraki aşamada kurumsal müşteriler");
assert.equal(data.question_count,20);
assert.equal(data.questions.length,20);
const ids=new Set();
let abstentions=0;
for(const item of data.questions){
 assert.match(item.id,/^RAG-\d{3}$/);
 assert.equal(ids.has(item.id),false,"duplicate case id: "+item.id);ids.add(item.id);
 assert.ok(item.query.length>=12);
 assert.ok(["tr","en"].includes(item.language));
 assert.ok(["beginner","expert"].includes(item.audience));
 assert.ok(Array.isArray(item.expected_sources)&&item.expected_sources.length>0);
 assert.ok(Array.isArray(item.must_include)&&item.must_include.length>0);
 for(const source of item.expected_sources)await access(new URL("../../"+source,import.meta.url));
 if(item.abstain)abstentions++;
}
assert.equal(abstentions,2);
console.log("ALBIDU_RAG_EVAL_DATASET_PASSED: 20 unique Turkish cases, 18 answerable and 2 abstention cases; every expected source exists.");
