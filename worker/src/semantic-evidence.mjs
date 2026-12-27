export function validateSemanticEvidence({ category, evidence, sourceText, reason }, normalize) {
  if (typeof normalize !== "function") {
    throw new TypeError("normalize fonksiyonu gereklidir.");
  }
  const normalizedEvidence = normalize(evidence);
  const normalizedSource = normalize(sourceText);
  const isPositiveClassification = category === "direct" || category === "indirect";
  const evidenceMissing = !normalizedEvidence && isPositiveClassification;
  const evidenceInvalid = evidence
    ? !normalizedEvidence || !normalizedSource.includes(normalizedEvidence)
    : evidenceMissing;
  if (evidenceInvalid) {
    return {
      category: "uncertain",
      reason: evidenceMissing
        ? "Doğrudan veya dolaylı ilgililik için kaynakta doğrulanabilir kanıt sunulmadı."
        : "Modelin sunduğu kanıt kaynak metninde doğrulanamadı.",
      evidence: "",
      evidenceMissing,
      evidenceInvalid: true
    };
  }
  return { category, reason, evidence, evidenceMissing: false, evidenceInvalid: false };
}
