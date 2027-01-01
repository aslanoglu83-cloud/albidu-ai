import assert from "node:assert/strict";
import { isSensitiveMemoryValue } from "../src/memory-safety.mjs";

const sensitiveCases = [
  "I was diagnosed with diabetes.",
  "I have cancer and need treatment.",
  "My political opinion is private.",
  "I voted for this party.",
  "My religion is important to me.",
  "I am Muslim.",
  "My ethnic origin is Kurdish.",
  "My sexual orientation is private.",
  "Ich habe Krebs.",
  "Meine Diagnose ist Diabetes.",
  "Mon diagnostic est le diabète.",
  "Je suis chrétien.",
  "Tengo depresión.",
  "Soy musulmán.",
  "Ho una diagnosi di cancro.",
  "Minha doença exige tratamento.",
  "Diyabet hastalığım var.",
  "Siyasi görüşüm farklı.",
  "糖尿病の診断を受けました。",
  "我的政治观点是私人的。",
  "لدي مرض السرطان.",
  "ديني مهم بالنسبة لي."
];

for (const value of sensitiveCases) {
  assert.equal(isSensitiveMemoryValue(value), true, "Sensitive value was not blocked: " + value);
}

const safeCases = [
  "I work as a procurement manager.",
  "I prefer concise answers.",
  "My project uses a PostgreSQL database.",
  "I live in Istanbul.",
  "Please remember that I prefer Turkish responses.",
  "Duha likes football."
];

for (const value of safeCases) {
  assert.equal(isSensitiveMemoryValue(value), false, "Non-sensitive value was incorrectly blocked: " + value);
}

console.log("Persistent-memory privacy filter: " + sensitiveCases.length + " sensitive and " + safeCases.length + " safe cases passed.");
