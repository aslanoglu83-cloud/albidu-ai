import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exchangeOAuthCode } from "../../integrations/src/oauth-broker.mjs";
import { revokeOAuthToken } from "../../integrations/src/oauth-revocation.mjs";
import { createGitHubAdapter } from "../../integrations/src/provider-adapters.mjs";
import { createCloudflareMcpGuardedFetch } from "../../integrations/src/cloudflare-mcp-egress.mjs";

const sourcePaths = [
  "integrations/src/oauth-broker.mjs",
  "integrations/src/oauth-revocation.mjs",
  "integrations/src/provider-adapters.mjs",
  "integrations/src/mcp-transport.mjs",
  "integrations/src/cloudflare-mcp-egress.mjs",
  "worker/src/integrations-api.js"
];
for (const path of sourcePaths) {
  const source = readFileSync(path, "utf8");
  assert.doesNotMatch(source, /redirect\s*:\s*["']error["']/,
    path + " must not use the unsupported Workers redirect:error mode.");
}
const redirectResponse = () => new Response(null, {
  status: 302,
  headers: { Location: "https://redirect-target.invalid/" }
});

await assert.rejects(
  exchangeOAuthCode({
    providerId: "github",
    code: "authorization-code",
    expectedState: "state-value-state-value-state-value-123456",
    receivedState: "state-value-state-value-state-value-123456",
    transaction: {
      providerId: "github",
      redirectUri: "https://albidu.example/integrations/oauth/callback",
      codeVerifier: "012345678901234567890123456789012345678901234567",
      expiresAt: Date.now() + 60_000
    },
    clientId: "test-client",
    clientSecret: "test-secret",
    fetchImpl: async (_url, init) => {
      assert.equal(init.redirect, "manual");
      return redirectResponse();
    }
  }),
  /HTTP 302/
);

const adapter = createGitHubAdapter({
  fetchImpl: async (_url, init) => {
    assert.equal(init.redirect, "manual");
    return redirectResponse();
  }
});
await assert.rejects(adapter.health(), /HTTP 302/);

await assert.rejects(
  revokeOAuthToken({
    providerId: "google-workspace",
    accessToken: "test-access-token",
    fetchImpl: async (_url, init) => {
      assert.equal(init.redirect, "manual");
      return redirectResponse();
    }
  }),
  /HTTP 302/
);

const guardedFetch = createCloudflareMcpGuardedFetch({
  fetchImpl: async (_url, init) => {
    assert.equal(init.redirect, "manual");
    return redirectResponse();
  },
  allowedHosts: ["mcp.example.com"]
});
await assert.rejects(
  guardedFetch("https://mcp.example.com/rpc", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream"
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" })
  }),
  /rejected an HTTP redirect/
);

console.log("Cloudflare-safe redirect handling: source scan and 4 redirect rejection tests passed.");
