import assert from "node:assert/strict";
import { validateSourceConflicts } from "../worker/src/source-conflicts.mjs";

const normalize = value => String(value || "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/\p{M}/gu, "")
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

// Gerçek yayınlardan alınan örnekler: DANMASK-19 ile Bangladeş küme-RCT'si
// aynı estimand'ı ölçmez (maske takan bireyin korunması vs. toplum düzeyinde
// maske kullanımını artıran müdahalenin etkisi). Bu nedenle otomatik "çelişki"
// sayılmamalı; kapsam farkı olarak korunmalıdır.
const realStudySources = [
  {
    _sourceId: "DANMASK",
    title: "Effectiveness of Adding a Mask Recommendation to Other Public Health Measures to Prevent SARS-CoV-2 Infection in Danish Mask Wearers",
    content: "The recommendation to wear surgical masks to supplement other public health measures did not reduce the SARS-CoV-2 infection rate among wearers by more than 50% in a community with modest infection rates."
  },
  {
    _sourceId: "BANGLADESH",
    title: "Impact of community masking on COVID-19: A cluster-randomized trial in Bangladesh",
    content: "Adjusting for baseline covariates, the intervention reduced symptomatic seroprevalence by 9.5%. We find that surgical masks are particularly effective in reducing symptomatic seroprevalence of SARS-CoV-2."
  }
];
const realMaskScope = validateSourceConflicts([{
  relation: "different_scope",
  sourceAId: "DANMASK",
  sourceBId: "BANGLADESH",
  claimA: "Mask recommendation did not reduce infection among wearers by more than 50%.",
  claimB: "Community-level mask promotion reduced symptomatic seroprevalence.",
  evidenceA: "did not reduce the SARS-CoV-2 infection rate among wearers by more than 50%",
  evidenceB: "the intervention reduced symptomatic seroprevalence by 9.5%",
  explanation: "One trial measured wearer-level self-protection; the other measured a community-level promotion intervention."
}], realStudySources, normalize);
assert.equal(realMaskScope.conflicts.length, 1, "Real-world scope-difference candidate retained");
assert.equal(realMaskScope.conflicts[0].status, "contextual_difference", "Different estimands must not be called contradiction");

// Gerçek vitamin D yayınları: katılımcı düzeyinde fiili alım analizi ile
// genel sağlıklı yetişkinlerde atanan günlük takviyenin etkisi aynı analiz
// yaklaşımı/popülasyon değildir. Bu aday kaybolmamalı ama kesin çelişki de sayılmamalı.
const vitaminDSources = [
  {
    _sourceId: "VITD-2012",
    title: "A Pooled Analysis of Vitamin D Dose Requirements for Fracture Prevention",
    content: "By quartiles of actual intake, reduction in the risk of fracture was shown only at the highest intake level, with a 30% reduction in the risk of hip fracture."
  },
  {
    _sourceId: "VITD-2022",
    title: "Supplemental Vitamin D and Incident Fractures in Midlife and Older Adults",
    content: "Supplemental vitamin D3, as compared with placebo, did not have a significant effect on total fractures, nonvertebral fractures, or hip fractures."
  }
];
const realVitaminDMethods = validateSourceConflicts([{
  relation: "different_methods",
  sourceAId: "VITD-2012",
  sourceBId: "VITD-2022",
  claimA: "Higher actual vitamin D intake was associated with lower hip-fracture risk in the highest intake quartile.",
  claimB: "Assigned vitamin D supplementation did not significantly reduce fractures in generally healthy adults.",
  evidenceA: "a 30% reduction in the risk of hip fracture",
  evidenceB: "did not have a significant effect on total fractures",
  explanation: "The analyses differ in exposure definition and study population; the results are not directly contradictory."
}], vitaminDSources, normalize);
assert.equal(realVitaminDMethods.conflicts.length, 1, "Real-world methodological-difference candidate retained");
assert.equal(realVitaminDMethods.conflicts[0].status, "contextual_difference", "Different analyses must not be called contradiction");

assert.throws(() => validateSourceConflicts([], sources, null), /normalize fonksiyonu gereklidir/);
console.log("AlBiDu source conflict evidence tests: 14 passed (12 core + 2 real-publication fixtures).");
