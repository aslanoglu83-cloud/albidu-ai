// Safe classification for Workers AI failures. Never return or log raw provider text.
const INTERNAL_HTTP_STATUS = Object.freeze({
  3003: 400, 3006: 413, 3007: 408, 3008: 408, 3023: 403, 3036: 429,
  3039: 400, 3040: 429, 3041: 403, 3042: 404, 5004: 400, 5005: 405,
  5007: 400, 5016: 403, 5018: 403, 5019: 405, 5028: 410, 5035: 403, 7003: 400
});
const INTERNAL_CODE_PATTERN = /\b(3003|3006|3007|3008|3023|3036|3039|3040|3041|3042|5004|5005|5007|5016|5018|5019|5028|5035|7003)\b/;
function findSafeErrorDetails(error) {
  let current = error;
  for (let depth = 0; current && depth < 3; depth++, current = current.cause) {
    const message = String(current?.message || current || "");
    const match = message.match(INTERNAL_CODE_PATTERN);
    const rawCode = Number.isInteger(current?.code) && INTERNAL_HTTP_STATUS[current.code] ? current.code : (match ? Number(match[1]) : null);
    const directStatus = [current?.status, current?.statusCode, current?.httpStatus, current?.response?.status].find(value => Number.isInteger(value) && value >= 400 && value <= 599);
    const httpMatch = message.match(/\b(?:HTTP(?:\s+status)?\s*[:=]?\s*)?(4\d\d|5\d\d)\b/i);
    const status = directStatus || (httpMatch ? Number(httpMatch[1]) : null) || (rawCode ? INTERNAL_HTTP_STATUS[rawCode] : null);
    if (status || rawCode) return { providerStatus: status || null, providerInternalCode: rawCode };
  }
  return { providerStatus: null, providerInternalCode: null };
}
function safeMessageClass(message) {
  const value = String(message || "").slice(0, 1200);
  if (/\b3006\b|too large|request size|payload size/i.test(value)) return "request_too_large";
  if (/\b3036\b|daily allocation|quota exhausted|account limited/i.test(value)) return "account_quota";
  if (/\b3040\b|capacity|overloaded|at capacity/i.test(value)) return "capacity";
  if (/\b3007\b|\b3008\b|timeout|timed out|deadline/i.test(value)) return "timeout";
  if (/\b429\b|rate.?limit|too many requests/i.test(value)) return "rate_limited";
  if (/\b401\b|\b403\b|unauthorized|forbidden|authentication/i.test(value)) return "authorization";
  if (/\b404\b|model.*not found|no such model/i.test(value)) return "model_not_found";
  if (/\b400\b|invalid|unsupported|schema|validation/i.test(value)) return "invalid_request";
  if (/\b5\d\d\b|internal server|service unavailable|internal error/i.test(value)) return "upstream_server";
  if (/workers ai|cloudflare|\bai\b/i.test(value)) return "provider_error";
  if (/fetch failed|network|socket|connection/i.test(value)) return "network";
  return value ? "unclassified" : "empty";
}

// Only property names, primitive metadata and allowlisted message categories are emitted.
// Never serialize raw exception messages, request/response bodies, headers or prompt data.
function safeErrorShape(error) {
  if (!error || (typeof error !== "object" && typeof error !== "function")) {
    return { valueType: typeof error, chain: [] };
  }
  const chain = [];
  let current = error;
  for (let depth = 0; current && depth < 3; depth++) {
    const keys = (() => {
      try { return Object.keys(current).slice(0, 20); } catch { return []; }
    })();
    const message = String(current?.message || "");
    const response = current?.response;
    chain.push({
      name: String(current?.name || current?.constructor?.name || "Error").slice(0, 40),
      ownKeys: keys,
      messageLength: message.length,
      messageClass: safeMessageClass(message),
      status: Number.isInteger(current?.status) ? current.status : null,
      statusCode: Number.isInteger(current?.statusCode) ? current.statusCode : null,
      httpStatus: Number.isInteger(current?.httpStatus) ? current.httpStatus : null,
      code: Number.isInteger(current?.code) ? current.code : null,
      responseStatus: Number.isInteger(response?.status) ? response.status : null,
      hasResponse: Boolean(response),
      hasCause: Boolean(current?.cause)
    });
    current = current?.cause;
  }
  return { valueType: typeof error, chain };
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
    : /AI binding|env\.AI|Workers AI/i.test(message) || ["research_final_inference", "normal_final_inference", "news_claim_verification"].includes(stage) ? "AI_SERVICE_ERROR"
    : /Tavily/i.test(message) ? "SEARCH_SERVICE_ERROR"
    : /Supabase|PostgREST|auth\/v1/i.test(message) ? "AUTH_OR_DATABASE_ERROR"
    : /D1|SQLITE|database|no such table/i.test(message) ? "DATABASE_ERROR" : "UNCLASSIFIED_ERROR";
  return { errorType, errorCode, providerStatus, providerInternalCode, fallbackProviderStatus, fallbackInternalCode, errorShape: safeErrorShape(error), fallbackErrorShape: error?.researchFallback?.errorShape || null };
}


// Localized, actionable messages for common upstream AI failures.
// These distinguish provider/account limits from the user's AlBiDu quota.
export function getAIUserFacingFailureMessage(diagnostics = {}) {
  const code = diagnostics.providerInternalCode ?? diagnostics.fallbackInternalCode;
  const status = diagnostics.providerStatus ?? diagnostics.fallbackProviderStatus;
  if (code === 3036) return "Yapay zekâ sağlayıcısının günlük ücretsiz kullanım sınırı doldu. Bu, AlBiDu hesabınızın soru kotası değildir; sağlayıcının kullanım hakkı yenilendiğinde tekrar deneyin.";
  if (code === 3040) return "Yapay zekâ sağlayıcısı şu anda kapasite sınırında. Biraz sonra tekrar deneyin.";
  if (code === 3007 || code === 3008 || status === 408) return "Yapay zekâ sağlayıcısından zamanında yanıt alınamadı. Biraz sonra tekrar deneyin.";
  if (code === 5007 || code === 3042 || code === 5028 || status === 404) return "Yapay zekâ modeli sağlayıcı tarafında bulunamadı veya kullanılamıyor. Teknik ekibin model yapılandırmasını incelemesi gerekiyor.";
  if (status === 401 || status === 403) return "Yapay zekâ sağlayıcısının hesap veya yetki kısıtlaması isteği engelledi. Teknik yapılandırma kontrol edilmeli.";
  if (status === 429) return "Yapay zekâ sağlayıcısı istek sınırına ulaştı. Biraz sonra tekrar deneyin.";
  if (status >= 500) return "Yapay zekâ sağlayıcısında geçici bir hizmet sorunu var. Biraz sonra tekrar deneyin.";
  return "AlBiDu AI isteği teknik bir nedenle tamamlayamadı. Lütfen tekrar deneyin.";
}
