// Safe classification for Workers AI failures. Never return or log raw provider text.
const getProviderStatus = message => {
  const match = String(message || "").match(/\\b(?:HTTP(?:\\s+status)?\\s*[:=]?\\s*)?(4\\d\\d|5\\d\\d)\\b/i);
  return match ? Number(match[1]) : null;
};

export function classifyAIWorkerError(error, stage = "") {
  const message = String(error?.message || "");
  const providerStatus = getProviderStatus(message);
  const fallbackProviderStatus = Number.isInteger(error?.researchFallback?.providerStatus)
    ? error.researchFallback.providerStatus
    : null;
  const errorType = error?.name === "AbortError" || /timeout|timed out|zaman aşımı/i.test(message)
    ? "timeout"
    : error?.name === "TypeError"
      ? "network_or_runtime"
      : "service_or_runtime";

  // Classify provider HTTP failures before the broad stage-based AI fallback.
  // This distinguishes invalid model inputs/configuration from service outages.
  const statusForClassification = providerStatus ?? fallbackProviderStatus;
  const errorCode = statusForClassification === 401 || statusForClassification === 403
    ? "UPSTREAM_AUTH_ERROR"
    : statusForClassification === 404
      ? "UPSTREAM_MODEL_NOT_FOUND"
      : statusForClassification === 429
        ? "UPSTREAM_RATE_LIMIT"
        : statusForClassification !== null && statusForClassification >= 500
          ? "UPSTREAM_SERVER_ERROR"
          : statusForClassification === 408
            ? "UPSTREAM_TIMEOUT"
            : [400, 413, 415, 422].includes(statusForClassification)
              ? "UPSTREAM_REQUEST_REJECTED"
              : errorType === "timeout"
                ? "UPSTREAM_TIMEOUT"
                : errorType === "network_or_runtime"
                  ? "NETWORK_OR_RUNTIME_ERROR"
                  : /AI binding|env\\.AI|Workers AI/i.test(message) ||
                    stage === "research_final_inference" ||
                    stage === "normal_final_inference" ||
                    stage === "news_claim_verification"
                    ? "AI_SERVICE_ERROR"
                    : /Tavily/i.test(message)
                      ? "SEARCH_SERVICE_ERROR"
                      : /Supabase|PostgREST|auth\\/v1/i.test(message)
                        ? "AUTH_OR_DATABASE_ERROR"
                        : /D1|SQLITE|database|no such table/i.test(message)
                          ? "DATABASE_ERROR"
                          : "UNCLASSIFIED_ERROR";

  return { errorType, errorCode, providerStatus, fallbackProviderStatus };
}
