// Normalize the supported Workers AI text-generation response envelopes.
// Deliberately excludes reasoning/analysis fields so private model reasoning is
// never exposed as the assistant's user-facing answer.
function readText(value, depth = 0, seen = new Set()) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || depth > 8) return "";
  if (seen.has(value)) return "";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map(item => readText(item, depth + 1, seen)).filter(Boolean).join("\n");
  }

  const directKeys = ["text", "output_text", "content", "parts", "items", "segments", "value", "body", "payload", "output", "response", "message", "result", "data", "choices", "candidate", "candidates", "generation", "generations"];
  for (const key of directKeys) {
    if (!(key in value)) continue;
    const extracted = readText(value[key], depth + 1, seen).trim();
    if (extracted) return extracted;
  }

  return "";
}

export function extractAIAnswer(result) {
  if (!result || typeof result !== "object") return "";

  const message = result?.choices?.[0]?.message;
  const candidates = [
    message?.content,
    message?.refusal,
    result?.choices?.[0]?.text,
    result?.output_text,
    result?.output,
    result?.response,
    result?.content,
    result?.message?.content,
    result?.result,
    result?.data,
    result?.candidates,
    result?.candidate,
    result?.generation,
    result?.generations
  ];

  for (const candidate of candidates) {
    const answer = readText(candidate).trim();
    if (answer) return answer;
  }

  return "";
}
