// Bounded retry for transient Cloudflare Workers AI inference failures.
// Never retries clearly invalid requests or authentication/configuration errors.
const PERMANENT_FAILURE = /(?:HTTP\\s*)?(?:400|401|403)\\b|invalid (?:argument|request|schema)|unsupported (?:parameter|model)|model (?:was )?not found|unauthorized|forbidden/i;
const TRANSIENT_FAILURE = /(?:HTTP\\s*)?(?:408|425|429|5\\d\\d)\\b|timeout|timed out|temporar|rate.?limit|overload|capacity|network|fetch failed|connection|internal error|service unavailable|busy/i;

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
