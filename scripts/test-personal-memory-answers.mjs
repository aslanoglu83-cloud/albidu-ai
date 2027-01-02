import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { isSonNameQuestion, resolveSonNameAnswer } from "../worker/src/personal-memory-answers.mjs";

assert.equal(isSonNameQuestion("Oğlumun adı ne?"), true);
assert.equal(isSonNameQuestion("Çocuğumun ismi nedir?"), true);
assert.equal(isSonNameQuestion("Bugün hava nasıl?"), false);

// Match the exact key shape currently stored in the live Supabase table: "oğul_adı".
assert.equal(
  resolveSonNameAnswer("Oğlumun adı ne?", [
    { memory_key: "oğul_adı", memory_value: "Duha" }
  ]),
  "Oğlunuzun adı Duha."
);

const memory = [{ memory_key: "son_name", memory_value: "Duha Aslanoğlu" }];
assert.equal(
  resolveSonNameAnswer("Oğlumun adı ne?", memory),
  "Oğlunuzun adı Duha Aslanoğlu."
);
assert.match(
  resolveSonNameAnswer("Oğlumun adı ne?", []),
  /yanlış|tahmin|uydurmayacağım/i
);
assert.match(
  resolveSonNameAnswer("Oğlumun adı ne?", memory, false),
  /yanlış|tahmin|uydurmayacağım/i
);
assert.equal(resolveSonNameAnswer("Başka bir soru", memory), null);

// Stored extraction artifacts must not be repeated as factual names.
for (const badValue of ["nr", "N/R", "n/a", "unknown", "bilinmiyor", "null", "undefined", "test", "   "]) {
  const result = resolveSonNameAnswer("Oğlumun adı ne?", [
    { memory_key: "son_name", memory_value: badValue }
  ]);
  assert.match(result, /güvenilir biçimde doğrulayamadım/, "reject invalid stored value: " + badValue);
}

// A bad preferred full-name row must not hide a usable regular name row.
assert.equal(
  resolveSonNameAnswer("Oğlumun adı ne?", [
    { memory_key: "son_full_name", memory_value: "nr" },
    { memory_key: "son_name", memory_value: "Duha" }
  ]),
  "Oğlunuzun adı Duha."
);

const worker=await readFile(new URL("../worker/src/index.js",import.meta.url),"utf8");
assert.match(worker,/resolveSonNameAnswer/);
assert.match(worker,/oğul_adı/,"legacy Turkish family-memory key must be loaded");
assert.match(worker,/await commitQuestionQuota\(\);[\s\S]*?return sse\(deterministicMemoryAnswer\)/,"deterministic answers must commit a real user's quota reservation");

console.log("PERSONAL_MEMORY_ANSWER_TESTS_PASSED: question detection, valid value, abstention, disabled memory and invalid-value rejection");
