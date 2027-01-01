// Safe classification for Workers AI failures. Never return or log raw provider text.
const INTERNAL_HTTP_STATUS = Object.freeze({
  3003: 400, 3006: 413, 3007: 408, 3008: 408, 3023: 403, 3036: 429,
  3039: 400, 3040: 429, 3041: 403, 3042: 404, 5004: 400, 5005: 405,
  5007: 400, 5016: 403, 5018: 403, 5019: 405, 5028: 410, 5035: 403, 7003: 400
});
const INTERNAL_CODE_PATTERN = /\\b(3003|3006|3007|3008|3023|3036|3039|3040|3041|3042|5004|5005|5007|5016|5018|5019|5028|5035|7003)\\b/;
function findSafeErrorDetails(error) {
  let current = error;
  for (let depth = 0; current && depth < 3; depth++, current = current.cause) {
    const message = String(current?.message || current || "");
    const match = message.match(INTERNAL_CODE_PATTERN);
    const rawCode = Number.isInteger(current?.code) && INTERNAL_HTTP_STATUS[current.code] ? current.code : (match ? Number(match[1]) : null);
    const directStatus = [current?.status, current?.statusCode, current?.httpStatus, current?.response?.status].find(value => Number.isInteger(value) && value >= 400 && value <= 599);
    const httpMatch = message.match(/\\b(?:HTTP(?:\\s+status)?\\s*[:=]?\\s*)?(4\\d\\d|5\\d\\d)\\b/i);
    const status = directStatus || (httpMatch ? Number(httpMatch[1]) : null) || (rawCode ? INTERNAL_HTTP_STATUS[rawCode] : null);
    if (status || rawCode) return { providerStatus: status || null, providerInternalCode: rawCode };
  }
  return { providerStatus: null, providerInternalCode: null };
}
export function classifyAIWorkerError(error, stage = "") {
  const message = String(error?.message || "");
  const details = findSafeErrorDetails(error);
  const providerStatus = details.providerStatus;
  const providerInternalCode = details.providerInternalCode;
  const fallbackProviderStatus = Number.isInteger(error?.researchFallback?.providerStatus) ? error.researchFallback.providerStatus : null;
  const fallbackInternalCode = Number.isInteger(error?.researchFallback?.providerInternalCode) ? error.researchFallback.providerInternalCode : null;
  const status = providerStatus ?? fallbackProviderStatus;
  const internalCode = providerInternalCode ?? fallbackInternalCode;
  const errorType = error?.name === "AbortError" || /timeout|timed out|zaman aşımı/i.test(message) || [3007, 3008].includes(internalCode)
    ? "timeout" : error?.name === "TypeError" ? "network_or_runtime" : "service_or_runtime";
  const errorCode = status === 401 || status === 403 ? "UPSTREAM_AUTH_ERROR"
    : status === 404 ? "UPSTREAM_MODEL_NOT_FOUND"
    : status === 429 ? (internalCode === 3036 ? "UPSTREAM_QUOTA_EXHAUSTED" : "UPSTREAM_RATE_LIMIT")
    : status !== null && status >= 500 ? "UPSTREAM_SERVER_ERROR"
    : status === 408 ? "UPSTREAM_TIMEOUT"
    : [400, 405, 410, 413, 422].includes(status) ? "UPSTREAM_REQUEST_REJECTED"
    : errorType === "timeout" ? "UPSTREAM_TIMEOUT"
    : errorType === "network_or_runtime" ? "NETWORK_OR_RUNTIME_ERROR"
    : /AI binding|env\\.AI|Workers AI/i.test(message) || ["research_final_inference", "normal_final_inference", "news_claim_verification"].includes(stage) ? "AI_SERVICE_ERROR"
    : /Tavily/i.test(message) ? "SEARCH_SERVICE_ERROR"
    : /Supabase|PostgREST|auth\\/v1/i.test(message) ? "AUTH_OR_DATABASE_ERROR"
    : /D1|SQLITE|database|no such table/i.test(message) ? "DATABASE_ERROR" : "UNCLASSIFIED_ERROR";
  return { errorType, errorCode, providerStatus, providerInternalCode, fallbackProviderStatus, fallbackInternalCode };
}
