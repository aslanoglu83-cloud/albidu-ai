// Cloudflare Workers outbound HTTP guard for administrator-approved MCP hosts.
// On deployed Workers, global fetch rejects direct IP literals and DNS targets that
// resolve to private, loopback, link-local, broadcast, or internal Cloudflare ranges.
// This wrapper adds exact host allowlisting, HTTPS-only policy, redirect denial,
// strict MCP JSON-RPC method/header validation, and bounded request bodies.
const MAX_REQUEST_BYTES = 32 * 1024;
const ALLOWED_METHODS = new Set(["initialize","notifications/initialized","tools/list","tools/call"]);
const ALLOWED_HEADERS = new Set(["accept","content-type","mcp-session-id"]);
const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function validateHost(host) {
  const value = String(host || "").toLowerCase();
  const reservedSuffixes = [".localhost", ".local", ".internal", ".test", ".example", ".invalid", ".onion", ".arpa"];
  if (!HOSTNAME.test(value) || value.endsWith(".") ||
      value === "localhost" || reservedSuffixes.some(suffix => value.endsWith(suffix)) ||
      value.includes(":") || value.split(".").every(label => /^\d+$/.test(label)) ||
      /^0x[0-9a-f]+$/i.test(value)) {
    throw new Error("MCP egress hostname is not a valid public DNS hostname.");
  }
  return value;
}

function validateEndpoint(input, allowedHosts) {
  let url;
  try {
    url = new URL(typeof input === "string" ? input : input?.url);
  } catch {
    throw new Error("MCP egress requires a valid HTTPS endpoint.");
  }
  const host = validateHost(url.hostname);
  if (url.protocol !== "https:" || url.username || url.password ||
      url.hash || url.search || (url.port && url.port !== "443")) {
    throw new Error("MCP egress permits only HTTPS endpoints without credentials, query, fragment or non-standard ports.");
  }
  if (!allowedHosts.has(host)) throw new Error("MCP egress hostname is not in the administrator allowlist.");
  return url;
}

function validateRequest(init = {}) {
  if (String(init.method || "GET").toUpperCase() !== "POST") {
    throw new Error("MCP egress permits POST requests only.");
  }
  if (init.redirect !== undefined && init.redirect !== "manual") {
    throw new Error("MCP requests must use manual redirect handling.");
  }
  const headers = new Headers(init.headers || {});
  for (const [name] of headers) {
    if (!ALLOWED_HEADERS.has(name.toLowerCase())) throw new Error("MCP egress request contains a forbidden header.");
  }
  const acceptedTypes = (headers.get("accept") || "").toLowerCase().split(",").map(value => value.trim());
  if ((headers.get("content-type") || "").toLowerCase() !== "application/json" ||
      !acceptedTypes.includes("application/json") || !acceptedTypes.includes("text/event-stream")) {
    throw new Error("MCP egress requires JSON request and JSON/SSE response headers.");
  }
  const sessionId = headers.get("mcp-session-id");
  if (sessionId && (sessionId.length > 256 || !/^[A-Za-z0-9._:-]+$/.test(sessionId))) {
    throw new Error("MCP egress session identifier is invalid.");
  }
  if (typeof init.body !== "string") throw new Error("MCP egress request body must be serialized JSON.");
  const bytes = new TextEncoder().encode(init.body).byteLength;
  if (bytes > MAX_REQUEST_BYTES) throw new Error("MCP egress request exceeds the 32 KB limit.");
  let rpc;
  try { rpc = JSON.parse(init.body); } catch { throw new Error("MCP egress request body is not valid JSON."); }
  if (!rpc || typeof rpc !== "object" || Array.isArray(rpc) ||
      rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string" ||
      !ALLOWED_METHODS.has(rpc.method)) {
    throw new Error("MCP egress permits only supported JSON-RPC protocol methods.");
  }
  return headers;
}

export function createCloudflareMcpGuardedFetch({
  fetchImpl,
  allowedHosts = [],
  timeoutMs = 8000
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("MCP egress requires an explicitly supplied Cloudflare fetch implementation.");
  }
  if (!Array.isArray(allowedHosts) || !allowedHosts.length) {
    throw new Error("MCP egress requires an administrator-managed hostname allowlist.");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 15000) {
    throw new Error("MCP egress timeout must be between 1 and 15 seconds.");
  }
  const allowlist = new Set(allowedHosts.map(validateHost));
  return async function guardedFetch(input, init = {}) {
    const url = validateEndpoint(input, allowlist);
    const headers = validateRequest(init);
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
    // Cloudflare's deployed global fetch enforces public-IP destination protections
    // after DNS resolution. redirect:error prevents an approved host redirecting elsewhere.
    const response = await fetchImpl(url.toString(), {
      method: "POST",
      headers,
      body: init.body,
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
      signal
    });
    if (response.status >= 300 && response.status < 400) {
      try { await response.body?.cancel?.(); } catch {}
      throw new Error("MCP egress rejected an HTTP redirect response.");
    }
    return response;
  };
}
