// Bounded retry for transient Cloudflare Workers AI inference failures.
// Never retries clearly invalid requests or authentication/configuration errors.
const PERMANENT_FAILURE = /(?:HTTP\s*)?(?:400|401|403)\b|\b(?:3003|3036|5004|5005|5007|5016|5018|5019|5028|5035|3042|7003)\b|invalid (?:argument|request|schema)|unsupported (?:parameter|model)|model (?:was )?not found|unauthorized|forbidden/i;
const TRANSIENT_FAILURE = /(?:HTTP\s*)?(?:408|425|429|5\d\d)\b|\b(?:3007|3008|3040)\b|timeout|timed out|temporar|rate.?limit|overload|capacity|network|fetch failed|connection|internal error|service unavailable|busy/i;

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function safeErrorShape(error) {
  if (!error || typeof error !== "object") return { valueType: typeof error, chain: [] };
  const chain = [];
  let current = error;
  for (let depth = 0; current && depth < 3; depth++) {
    const message = String(current?.message || "");
    let messageClass = "unclassified";
    if (/\b3006\b|too large|request size|payload size/i.test(message)) messageClass = "request_too_large";
    else if (/\b3036\b|daily allocation|quota exhausted|account limited/i.test(message)) messageClass = "account_quota";
    else if (/\b3040\b|capacity|overloaded|at capacity/i.test(message)) messageClass = "capacity";
    else if (/\b3007\b|\b3008\b|timeout|timed out|deadline/i.test(message)) messageClass = "timeout";
    else if (/\b429\b|rate.?limit|too many requests/i.test(message)) messageClass = "rate_limited";
    else if (/\b401\b|\b403\b|unauthorized|forbidden|authentication/i.test(message)) messageClass = "authorization";
    else if (/\b404\b|model.*not found|no such model/i.test(message)) messageClass = "model_not_found";
    else if (/\b400\b|invalid|unsupported|schema|validation/i.test(message)) messageClass = "invalid_request";
    else if (/\b5\d\d\b|internal server|service unavailable|internal error/i.test(message)) messageClass = "upstream_server";
    else if (/workers ai|cloudflare|\bai\b/i.test(message)) messageClass = "provider_error";
    else if (/fetch failed|network|socket|connection/i.test(message)) messageClass = "network";
    const response = current?.response;
    let ownKeys = [];
    try { ownKeys = Object.keys(current).slice(0, 20); } catch {}
    chain.push({
      name: String(current?.name || current?.constructor?.name || "Error").slice(0, 40),
      ownKeys,
      messageLength: message.length,
      messageClass,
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

export async function runAIWithRetry(ai, model, input, options = {}) {
  if (!ai || typeof ai.run !== "function") {
    throw new Error("Workers AI binding is unavailable.");
  }
  const attempts = Math.max(1, Math.min(3, Number(options.attempts) || 2));
  const delayMs = Math.max(0, Math.min(2000, Number(options.delayMs) || 350));
  const sleep = typeof options.sleep === "function" ? options.sleep : defaultSleep;
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await ai.run(model, input);
    } catch (error) {
      lastError = error;
      const message = String(error?.message || error || "");
      // Cloudflare 3036 is a daily account allocation exhaustion, not a
      // transient 429. Never retry it even when the provider also includes HTTP 429.
      const dailyAllocationExhausted = /\\b3036\\b|daily free allocation|daily allocation exhausted/i.test(message);
      const retryable = !dailyAllocationExhausted &&
        (!PERMANENT_FAILURE.test(message) || TRANSIENT_FAILURE.test(message));
      if (!retryable || attempt + 1 >= attempts) break;
      await sleep(delayMs * (attempt + 1));
    }
  }
  throw lastError || new Error("Workers AI inference failed.");
}


const NON_RECOVERABLE_RESEARCH_FAILURE = /(?:HTTP\s*)?(?:401|403|404)\b|\b(?:3003|3036|3042|5004|5005|5007|5016|5018|5019|5028|5035|7003)\b|unauthorized|forbidden|model (?:was )?not found|Workers AI binding is unavailable/i;

/**
 * Research synthesis fallback:
 * 1) Try the full conversation with bounded transient retries.
 * 2) If it still fails, retry with only system + latest user messages,
 *    preserving the complete research evidence embedded in the system prompt.
 * 3) Lower output budget on fallback to reduce capacity pressure.
 */
export async function runAIWithResearchFallback(ai, model, input, options = {}) {
  const messages = Array.isArray(input?.messages) ? input.messages : [];
  if (!messages.length) {
    return runAIWithRetry(ai, model, input, options);
  }

  try {
    return await runAIWithRetry(ai, model, input, {
      ...options,
      attempts: options.primaryAttempts ?? 2,
      delayMs: options.primaryDelayMs ?? 700
    });
  } catch (primaryError) {
    const primaryMessage = String(primaryError?.message || primaryError || "");
    if (NON_RECOVERABLE_RESEARCH_FAILURE.test(primaryMessage)) {
      throw primaryError;
    }

    const systemMessage = messages.find(message => message?.role === "system");
    const latestUserMessage = [...messages].reverse().find(message => message?.role === "user");
    // Callers may provide a purpose-built compact prompt that preserves evidence
    // while removing unrelated memory, long policy text, and conversation history.
    const suppliedFallbackMessages = Array.isArray(options.fallbackMessages)
      ? options.fallbackMessages.filter(message =>
          message && ["system", "user"].includes(message.role) &&
          typeof message.content === "string" && message.content.length > 0
        )
      : null;
    const compactMessages = suppliedFallbackMessages?.length
      ? suppliedFallbackMessages
      : [
          ...(systemMessage ? [systemMessage] : []),
          ...(latestUserMessage && latestUserMessage !== systemMessage ? [latestUserMessage] : [])
        ];
    if (!compactMessages.length) throw primaryError;

    const fallbackInput = {
      ...input,
      messages: compactMessages,
      max_tokens: Math.min(
        2800,
        Math.max(1200, Number(input.max_tokens) || 2800)
      ),
      reasoning_effort: "low",
      stream: false
    };

    try {
      return await runAIWithRetry(ai, model, fallbackInput, {
        ...options,
        attempts: options.fallbackAttempts ?? 2,
        delayMs: options.fallbackDelayMs ?? 900
      });
    } catch (fallbackError) {
      // Preserve only safe fallback metadata. Raw provider text remains private
      // and is never copied into the client response or structured logs.
      if (primaryError && typeof primaryError === "object") {
        const fallbackMessage = String(fallbackError?.message || fallbackError || "");
        const codeMatch = fallbackMessage.match(/\b(3003|3006|3007|3008|3023|3036|3039|3040|3041|3042|5004|5005|5007|5016|5018|5019|5028|5035|7003)\b/);
        const fallbackInternalCode = Number.isInteger(fallbackError?.code) ? fallbackError.code : (codeMatch ? Number(codeMatch[1]) : null);
        const statusMatch = fallbackMessage.match(/\b(?:HTTP(?:\s+status)?\s*[:=]?\s*)?(4\d\d|5\d\d)\b/i);
        primaryError.researchFallback = {
          providerStatus: Number(fallbackError?.status || fallbackError?.statusCode || 0) || (statusMatch ? Number(statusMatch[1]) : null),
          providerInternalCode: fallbackInternalCode,
          errorName: String(fallbackError?.name || fallbackError?.constructor?.name || "Error").slice(0, 40),
          errorShape: safeErrorShape(fallbackError)
        };
      }
      throw primaryError;
    }
  }
}
