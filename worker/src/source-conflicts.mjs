const RELATIONS = new Set([
  "contradiction",
  "different_scope",
  "different_methods",
  "complementary",
  "uncertain"
]);

function clean(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

/**
 * Validates source identity and literal evidence for model-proposed source conflicts.
 * This function does not decide whether two claims are logically contradictory.
 * A validated "contradiction" is therefore returned as a potential contradiction,
 * never as a machine-certified fact.
 */
export function validateSourceConflicts(conflicts = [], sources = [], normalize) {
  if (typeof normalize !== "function") {
    throw new TypeError("normalize fonksiyonu gereklidir.");
  }

  const sourceById = new Map(
    sources
      .filter(source => source && source._sourceId != null)
      .map(source => [String(source._sourceId), source])
  );
  const accepted = [];
  const rejected = [];
  const seenPairs = new Set();

  if (!Array.isArray(conflicts)) {
    return {
      conflicts: [],
      rejected: [{ index: -1, reason: "Çelişki listesi dizi biçiminde değil." }]
    };
  }

  for (let index = 0; index < Math.min(conflicts.length, 30); index++) {
    const item = conflicts[index] || {};
    const sourceAId = clean(item.sourceAId, 100);
    const sourceBId = clean(item.sourceBId, 100);
    const sourceA = sourceById.get(sourceAId);
    const sourceB = sourceById.get(sourceBId);
    const relation = clean(item.relation, 40);
    const claimA = clean(item.claimA, 500);
    const claimB = clean(item.claimB, 500);
    const evidenceA = clean(item.evidenceA, 500);
    const evidenceB = clean(item.evidenceB, 500);
    const explanation = clean(item.explanation, 700);

    let reason = "";
    if (!sourceAId || !sourceBId) {
      reason = "Kaynak kimliklerinden biri eksik.";
    } else if (sourceAId === sourceBId) {
      reason = "İki taraf aynı kaynağa işaret ediyor.";
    } else if (!sourceA || !sourceB) {
      reason = "Kaynak kimliklerinden biri araştırma kümesinde bulunamadı.";
    } else if (!RELATIONS.has(relation)) {
      reason = "İlişki türü geçersiz.";
    } else if (!claimA || !claimB || !evidenceA || !evidenceB || !explanation) {
      reason = "İddia, iki kanıt alıntısı ve açıklama zorunludur.";
    } else if (normalize(evidenceA).length < 12 || normalize(evidenceB).length < 12) {
      reason = "Kanıt alıntıları doğrulanabilir uzunlukta değil.";
    } else {
      const textA = normalize(String(sourceA.title || "") + " " + String(sourceA.content || ""));
      const textB = normalize(String(sourceB.title || "") + " " + String(sourceB.content || ""));
      if (!textA.includes(normalize(evidenceA))) {
        reason = "Birinci kanıt alıntısı kaynak metninde bulunamadı.";
      } else if (!textB.includes(normalize(evidenceB))) {
        reason = "İkinci kanıt alıntısı kaynak metninde bulunamadı.";
      }
    }

    const pairKey = [sourceAId, sourceBId].sort().join("::");
    if (!reason && seenPairs.has(pairKey)) {
      reason = "Aynı kaynak çifti birden fazla kez raporlandı.";
    }

    if (reason) {
      rejected.push({ index, reason });
      continue;
    }

    seenPairs.add(pairKey);
    accepted.push({
      relation,
      status: relation === "contradiction"
        ? "potential_contradiction"
        : relation === "uncertain"
          ? "unresolved"
          : "contextual_difference",
      sourceAId,
      sourceBId,
      claimA,
      claimB,
      evidenceA,
      evidenceB,
      explanation,
      evidenceVerified: true,
      semanticConclusionVerified: false
    });
  }

  if (conflicts.length > 30) {
    rejected.push({
      index: 30,
      reason: "Güvenlik sınırı nedeniyle ilk 30 kayıt dışında kalanlar değerlendirilmedi."
    });
  }

  return { conflicts: accepted, rejected };
}
