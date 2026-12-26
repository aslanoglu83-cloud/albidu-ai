import assert from "node:assert/strict";
import { validateSourceConflicts } from "../worker/src/source-conflicts.mjs";

const normalize = value => String(value || "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\\u0300-\\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o")
  .replace(/ş/g, "s").replace(/ü/g, "u")
  .replace(/[^a-z0-9]+/g, " ").trim();

const sources = [
  {
    _sourceId: "S1",
    title: "Araştırma A",
    content: "Bu araştırma yetişkinlerde günlük egzersizin kan basıncını düşürdüğünü göstermektedir."
  },
  {
    _sourceId: "S2",
    title: "Araştırma B",
    content: "Bu araştırma aynı müdahalenin incelenen grupta kan basıncını düşürmediğini göstermektedir."
  },
  {
    _sourceId: "S3",
    title: "Araştırma C",
    content: "Çocuk katılımcılarda kısa süreli egzersiz sonuçları farklı ölçülmüştür."
  }
];

const base = {
  relation: "contradiction",
  sourceAId: "S1",
  sourceBId: "S2",
  claimA: "Egzersiz kan basıncını düşürür.",
  claimB: "Egzersiz kan basıncını düşürmez.",
  evidenceA: "günlük egzersizin kan basıncını düşürdüğünü",
  evidenceB: "kan basıncını düşürmediğini göstermektedir",
  explanation: "İki kaynak aynı sonuç değişkeni için farklı bulgular bildiriyor."
};

const run = (name, conflicts, expectedAccepted, expectedRejected = 0) => {
  const result = validateSourceConflicts(conflicts, sources, normalize);
  assert.equal(result.conflicts.length, expectedAccepted, name + " accepted");
  assert.equal(result.rejected.length, expectedRejected, name + " rejected");
  return result;
};

const trueCandidate = run("İki ayrı kaynaktaki gerçek alıntılar kabul edilir", [base], 1);
assert.equal(trueCandidate.conflicts[0].status, "potential_contradiction");
assert.equal(trueCandidate.conflicts[0].evidenceVerified, true);
assert.equal(trueCandidate.conflicts[0].semanticConclusionVerified, false);

run("Kaynak kimliği eksikse reddedilir", [{ ...base, sourceAId: "" }], 0, 1);
run("Kaynak kimliği bulunamazsa reddedilir", [{ ...base, sourceBId: "S99" }], 0, 1);
run("Aynı kaynak iki tarafta kullanılırsa reddedilir", [{ ...base, sourceBId: "S1" }], 0, 1);
run("Birinci alıntı kaynakta yoksa reddedilir", [{ ...base, evidenceA: "tamamen uydurma kanıt cümlesi" }], 0, 1);
run("İkinci alıntı kaynakta yoksa reddedilir", [{ ...base, evidenceB: "başka bir uydurma kanıt cümlesi" }], 0, 1);
run("İlişki kategorisi geçersizse reddedilir", [{ ...base, relation: "kesinlikle_yalan" }], 0, 1);
run("İddialar veya açıklama eksikse reddedilir", [{ ...base, claimB: "" }], 0, 1);
run("Aynı kaynak çifti yinelenirse ikinci kayıt reddedilir", [base, { ...base, relation: "uncertain" }], 1, 1);

const scope = run("Farklı kapsam çelişki yerine kapsam farkı olarak tutulur", [{
  ...base,
  relation: "different_scope",
  sourceBId: "S3",
  evidenceB: "Çocuk katılımcılarda kısa süreli egzersiz sonuçları"
}], 1);
assert.equal(scope.conflicts[0].status, "contextual_difference");

const uncertain = run("Çözülemeyen değerlendirme belirsiz olarak etiketlenir", [{
  ...base,
  relation: "uncertain"
}], 1);
assert.equal(uncertain.conflicts[0].status, "unresolved");

assert.throws(() => validateSourceConflicts([], sources, null), /normalize fonksiyonu gereklidir/);
console.log("AlBiDu source conflict evidence tests: 12 passed.");
