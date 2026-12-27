import assert from "node:assert/strict";
import { isSonNameQuestion, resolveSonNameAnswer } from "../worker/src/personal-memory-answers.mjs";

assert.equal(isSonNameQuestion("Oğlumun adı ne?"), true);
assert.equal(isSonNameQuestion("Çocuğumun ismi nedir?"), true);
assert.equal(isSonNameQuestion("Bugün hava nasıl?"), false);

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

console.log("PERSONAL_MEMORY_ANSWER_TESTS_PASSED: 6");
