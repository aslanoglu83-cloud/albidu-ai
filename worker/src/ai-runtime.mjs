// Bounded retry for transient Cloudflare Workers AI inference failures.
// Never retries clearly invalid requests or authentication/configuration errors.
const PERMANENT_FAILURE = /(?:HTTP\s*)?(?:400|401|403)\b|invalid (?:argument|request|schema)|unsupported (?:parameter|model)|model (?:was )?not found|unauthorized|forbidden/i;
const TRANSIENT_FAILURE = /(?:HTTP\s*)?(?:408|425|429|5\d\d)\b|timeout|timed out|temporar|rate.?limit|overload|capacity|network|fetch failed|connection|internal error|service unavailable|busy/i;

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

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
      const retryable = !PERMANENT_FAILURE.test(message) || TRANSIENT_FAILURE.test(message);
      if (!retryable || attempt + 1 >= attempts) break;
      await sleep(delayMs * (attempt + 1));
    }
  }
  throw lastError || new Error("Workers AI inference failed.");
}


const NON_RECOVERABLE_RESEARCH_FAILURE = /(?:HTTP\s*)?(?:401|403|404)\b|unauthorized|forbidden|model (?:was )?not found|Workers AI binding is unavailable/i;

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
        const statusMatch = fallbackMessage.match(/\\b(?:HTTP(?:\\s+status)?\\s*[:=]?\\s*)?(4\\d\\d|5\\d\\d)\\b/i);
        primaryError.researchFallback = {
          providerStatus: statusMatch ? Number(statusMatch[1]) : null,
          errorName: String(fallbackError?.name || "Error").slice(0, 40)
        };
      }
      throw primaryError;
    }
  }
}
