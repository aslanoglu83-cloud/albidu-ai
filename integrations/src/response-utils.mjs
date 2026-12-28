// Bounded response reader for OAuth/provider JSON endpoints.
// Enforces the cap while streaming so oversized bodies are never fully buffered.
export async function readBoundedResponseText(response, maxBytes = 256 * 1024) {
  if (!response || !Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error("Invalid bounded response configuration.");
  const declared = response.headers?.get?.("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) {
    try { await response.body?.cancel?.(); } catch {}
    throw new Error("Provider response exceeded the configured size limit.");
  }
  if (!response.body) return "";
  if (typeof response.body.getReader !== "function") throw new Error("Provider response stream is unavailable.");
  const reader = response.body.getReader(), chunks = [];
  let total = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { try { await reader.cancel(); } catch {} throw new Error("Provider response exceeded the configured size limit."); }
      chunks.push(value);
    }
  } finally { try { reader.releaseLock(); } catch {} }
  const bytes = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  try { return new TextDecoder("utf-8",{fatal:true}).decode(bytes); }
  catch { throw new Error("Provider response was not valid UTF-8."); }
}
