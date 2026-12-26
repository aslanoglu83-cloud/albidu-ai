function getHost(url) {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname.startsWith("www.") ? hostname.slice(4) : hostname;
  } catch {
    return "";
  }
}

function normalizeDoi(value) {
  return String(value || "")
    .trim()
    .replace("https://doi.org/", "")
    .replace("http://doi.org/", "")
    .replace("https://dx.doi.org/", "")
    .replace(/^doi:/i, "")
    .toLowerCase();
}

/**
 * Summarizes the breadth of source support, not the probability that a claim is true.
 * Distinct hostnames are only a diversity signal; they do not prove editorial or
 * evidentiary independence.
 */
export function buildEvidenceAssessment(sources = [], verificationReport = []) {
  const directSources = sources.filter(source =>
    source.relevanceStatus === "direct"
  );
  const hosts = new Set(
    directSources.map(source => getHost(source.url)).filter(Boolean)
  );
  const sourceDois = new Set(
    sources.map(source => normalizeDoi(source.doi)).filter(Boolean)
  );
  const verifiedDoiCount = new Set(
    verificationReport
      .filter(item => item.verified === true)
      .map(item => normalizeDoi(item.doi))
      .filter(doi => doi && sourceDois.has(doi))
  ).size;

  let level = "yetersiz";
  if (directSources.length >= 3 && hosts.size >= 3) {
    level = "geniş kaynak çeşitliliği";
  } else if (directSources.length >= 2 && hosts.size >= 2) {
    level = "orta düzey kaynak çeşitliliği";
  } else if (directSources.length >= 1) {
    level = "sınırlı kaynak desteği";
  }

  return {
    level,
    sourceCount: sources.length,
    directCount: directSources.length,
    distinctHostCount: hosts.size,
    verifiedDoiCount,
    note: "Bu değerlendirme kaynak desteği ve alan adı çeşitliliğini özetler; iddianın doğruluk olasılığı değildir. Farklı alan adları kaynakların bağımsız olduğunu kanıtlamaz."
  };
}
