import { INTEGRATION_CATALOG } from "../../integrations/src/catalog.mjs";
import { OAUTH_PROVIDERS, buildAuthorizationUrl } from "../../integrations/src/oauth-providers.mjs";
import { permissionsFromOAuthScopes } from "../../integrations/src/oauth-permissions.mjs";
import { createOAuthTransaction, assertAllowedRedirect, assertCallbackOriginMatches, assertOAuthIssuer, assertGrantedScopes, readOAuthCallbackParams } from "../../integrations/src/oauth-security.mjs";
import { exchangeOAuthCode } from "../../integrations/src/oauth-broker.mjs";
import { encryptCredential, decryptCredential } from "../../integrations/src/credential-vault.mjs";
import { resolveIntegrationKeyring, getIntegrationKey } from "../../integrations/src/credential-keyring.mjs";
import { createDefaultAdapterRegistry } from "../../integrations/src/default-registry.mjs";
import { createIntegrationGateway } from "../../integrations/src/integration-gateway.mjs";
import { validateMcpServerManifest } from "../../integrations/src/untrusted-extension-manifests.mjs";
import { revokeOAuthToken } from "../../integrations/src/oauth-revocation.mjs";
import { readBoundedResponseText } from "../../integrations/src/response-utils.mjs";

const PROVIDER_NAMES = Object.freeze({
  "google-workspace": "Google Workspace",
  github: "GitHub",
  slack: "Slack",
  dropbox: "Dropbox"
});
const OAUTH_PROVIDERS_ALLOWED = new Set(Object.keys(PROVIDER_NAMES));
const encoder = new TextEncoder();

function json(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function sha256(value) {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
function serviceHeaders(env) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Integration service is not configured.");
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
    "Content-Type": "application/json"
  };
}
async function dbRequest(env, path, init = {}) {
  if (!env.SUPABASE_URL) throw new Error("Integration database is not configured.");
  const response = await fetch(env.SUPABASE_URL + "/rest/v1/" + path, {
    ...init,
    headers: { ...serviceHeaders(env), ...(init.headers || {}) },
    signal: AbortSignal.timeout(12000)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { throw new Error("Integration database returned invalid JSON."); }
  if (!response.ok) {
    // Do not log database response bodies: they may contain identifiers or provider metadata.
    // Staging-safe diagnostics: log only a bounded code and known error category.
    // Never log response bodies, request headers, keys, tokens, identifiers, or provider metadata.
    const dbCode = typeof data?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(data.code)
      ? data.code
      : "UNKNOWN";
    const dbMessage = String(data?.message || "").toLowerCase();
    const dbCategory =
      /invalid api key|api key.*invalid/.test(dbMessage) ? "invalid_api_key" :
      /jwt.*(invalid|expired)|invalid.*jwt/.test(dbMessage) ? "jwt_rejected" :
      /permission denied for schema/.test(dbMessage) ? "schema_permission_denied" :
      /permission denied for table/.test(dbMessage) ? "table_permission_denied" :
      /permission denied for column/.test(dbMessage) ? "column_permission_denied" :
      /permission denied for function/.test(dbMessage) ? "function_permission_denied" :
      /permission denied for sequence/.test(dbMessage) ? "sequence_permission_denied" :
      /permission denied|not allowed/.test(dbMessage) ? "permission_denied" :
      /does not exist|could not find.*table|schema cache/.test(dbMessage) ? "schema_or_table_not_found" :
      /row-level security|rls/.test(dbMessage) ? "rls_rejected" :
      "other_database_error";
    console.error("INTEGRATION_DB_ERROR", response.status, dbCode, dbCategory);
    throw new Error("Integration storage operation failed.");
  }
  return data;
}
function activeEncryptionKey(env) {
  const ring = resolveIntegrationKeyring(env);
  return { keyBase64: ring.activeKey, keyVersion: ring.activeVersion };
}
function requireEncryptionKey(env, version) {
  return getIntegrationKey(env, version);
}
function oauthConfig(providerId, env) {
  const prefix = providerId === "google-workspace" ? "GOOGLE" : providerId.toUpperCase();
  const clientId = env[prefix + "_CLIENT_ID"];
  const clientSecret = env[prefix + "_CLIENT_SECRET"];
  if (!clientId || !clientSecret) throw new Error(providerId + " OAuth credentials are not configured.");
  return { clientId, clientSecret };
}

function integrationRateLimitIssue(env) {
  return !env.INTEGRATION_RATE_LIMITER || typeof env.INTEGRATION_RATE_LIMITER.limit !== "function"
    ? "Entegrasyon istek sınırı yapılandırılmamış."
    : null;
}
function integrationEncryptionIssue(env) {
  try { resolveIntegrationKeyring(env); return null; }
  catch { return "Entegrasyon şifreleme anahtarı yapılandırılmamış."; }
}
function oauthConfigurationIssue(providerId, env, origin) {
  const prefix = providerId === "google-workspace" ? "GOOGLE" : providerId.toUpperCase();
  if (!env[prefix + "_CLIENT_ID"] || !env[prefix + "_CLIENT_SECRET"]) {
    return providerId + " OAuth Client ID/Secret yapılandırılmamış.";
  }
  if (!env.INTEGRATION_OAUTH_REDIRECT_URI) return "OAuth callback adresi yapılandırılmamış.";
  if (env.INTEGRATION_OAUTH_REDIRECT_URI !== origin + "/integrations/oauth/callback") {
    return "OAuth callback adresi bu Worker ile eşleşmiyor.";
  }
  return integrationRateLimitIssue(env) || integrationEncryptionIssue(env);
}
function appRedirect(env, params) {
  const raw = env.INTEGRATION_APP_URL;
  if (!raw) throw new Error("Integration app redirect is not configured.");
  const url = new URL(raw);
  const configuredOrigin = env.INTEGRATION_APP_ORIGIN || "https://aslanoglu83-cloud.github.io";
  const allowedOrigin = new URL(configuredOrigin);
  const localStagingOrigin = env.INTEGRATION_ENV === "staging" &&
    allowedOrigin.protocol === "http:" && allowedOrigin.hostname === "localhost";
  if (
    allowedOrigin.origin !== configuredOrigin ||
    url.origin !== allowedOrigin.origin ||
    (allowedOrigin.protocol !== "https:" && !localStagingOrigin)
  ) {
    throw new Error("Integration app redirect is not allowlisted.");
  }
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.length < 120) url.searchParams.set(key, value);
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
async function recordAudit(env, row) {
  try {
    const safeRow = {
      user_id: row.user_id || row.userId,
      connection_id: row.connection_id || row.connectionId || null,
      provider_id: row.provider_id || row.providerId,
      action: row.action,
      permission: row.permission || null,
      outcome: row.outcome,
      request_id: row.request_id || row.requestId || null,
      safe_metadata: row.safe_metadata || {}
    };
    await dbRequest(env, "integration_audit_log", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(safeRow)
    });
  } catch (error) {
    console.error("INTEGRATION_AUDIT_WRITE_FAILED", String(error?.message || error));
    throw new Error("Integration audit could not be persisted; action was blocked.");
  }
}
async function verifyProviderToken(providerId, accessToken) {
  const endpoints = {
    "google-workspace": "https://www.googleapis.com/oauth2/v3/userinfo",
    github: "https://api.github.com/user",
    slack: "https://slack.com/api/auth.test",
    dropbox: "https://api.dropboxapi.com/2/users/get_current_account"
  };
  const response = await fetch(endpoints[providerId], {
    method: providerId === "dropbox" ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + accessToken,
      Accept: providerId === "github" ? "application/vnd.github+json" : "application/json",
      ...(providerId === "github" ? {
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "AlBiDu-AI"
      } : {}),
      ...(providerId === "dropbox" ? {"Content-Type":"application/json"} : {})
    },
    redirect: "manual",
    signal: AbortSignal.timeout(12000)
  });

  // Never try to parse an HTTP redirect body as a provider identity document.
  if (response.status >= 300 && response.status < 400) {
    throw new Error("Provider account verification was redirected unexpectedly (HTTP " + response.status + ").");
  }

  const contentType = response.headers?.get?.("content-type") || "unknown";
  const raw = await readBoundedResponseText(response, 256 * 1024);
  let profile;
  try {
    profile = raw ? JSON.parse(raw) : {};
  } catch {
    const bodyKind = !raw ? "empty" : /html/i.test(contentType) || /^\\s*<!doctype html|^\\s*<html/i.test(raw) ? "html" : "non-json";
    throw new Error(
      "Provider account verification returned a non-JSON response (HTTP " +
      response.status + "; content-type " + contentType.slice(0, 100) +
      "; body " + bodyKind + ")."
    );
  }
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    throw new Error("Provider account verification returned an invalid response.");
  }
  if (!response.ok || (providerId === "slack" && profile.ok !== true)) {
    throw new Error("Provider account verification failed (HTTP " + response.status + "); no connection was saved.");
  }
  if (providerId === "google-workspace" && !profile.sub) throw new Error("Google identity could not be verified.");
  if (providerId === "github" && !profile.id) throw new Error("GitHub identity could not be verified.");
  if (providerId === "slack" && !profile.team_id) throw new Error("Slack workspace identity could not be verified.");
  if (providerId === "dropbox" && !profile.account_id) throw new Error("Dropbox account identity could not be verified.");
  if (providerId === "google-workspace") {
    return { ref: String(profile.sub), displayName: profile.email || "Google Workspace" };
  }
  if (providerId === "github") {
    return { ref: String(profile.id), displayName: "GitHub · " + String(profile.login || "Hesap").slice(0, 60) };
  }
  if (providerId === "dropbox") {
    return { ref: String(profile.account_id), displayName: "Dropbox · " + String(profile.name?.display_name || "Hesap").slice(0, 60) };
  }
  return {
    ref: String(profile.team_id) + ":" + String(profile.user_id || profile.bot_id || "workspace"),
    displayName: "Slack · " + String(profile.team || "Çalışma alanı").slice(0, 60)
  };
}

async function saveConnectedTokens({ env, userId, providerId, tokens }) {
  const { keyBase64, keyVersion } = activeEncryptionKey(env);
  const connectionId = crypto.randomUUID();
  const identity = await verifyProviderToken(providerId, tokens.accessToken);
  const name = identity.displayName || PROVIDER_NAMES[providerId];
  const scopes = tokens.scope || [];
  assertGrantedScopes(OAUTH_PROVIDERS[providerId].scopes, scopes);
  const permissions = permissionsFromOAuthScopes(providerId, scopes);
  if (!permissions.length) throw new Error("Provider granted no supported AlBiDu capabilities.");
  const connection = {
    id: connectionId,
    user_id: userId,
    provider_id: providerId,
    display_name: name,
    status: "pending",
    granted_permissions: permissions,
    provider_scopes: scopes,
    provider_account_ref: identity.ref,
    connected_at: new Date().toISOString()
  };
  await dbRequest(env, "integration_connections", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(connection)
  });
  try {
    const access = await encryptCredential({
      plaintext: tokens.accessToken, keyBase64, keyVersion,
      userId, connectionId, providerId, tokenKind: "access"
    });
    let refresh = null;
    if (tokens.refreshToken) {
      refresh = await encryptCredential({
        plaintext: tokens.refreshToken, keyBase64, keyVersion,
        userId, connectionId, providerId, tokenKind: "refresh"
      });
    }
    await dbRequest(env, "integration_credentials", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        connection_id: connectionId,
        access_token_ciphertext: access.ciphertext,
        access_token_iv: access.iv,
        refresh_token_ciphertext: refresh?.ciphertext || null,
        refresh_token_iv: refresh?.iv || null,
        token_expires_at: tokens.expiresAt ? new Date(tokens.expiresAt).toISOString() : null,
        encryption_key_version: keyVersion
      })
    });
    await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(userId), {
      method: "PATCH",
      body: JSON.stringify({ status: "connected", updated_at: new Date().toISOString() })
    });
    connection.status = "connected";
  } catch (error) {
    try {
      await dbRequest(env, "integration_credentials?connection_id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
      await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(userId), { method: "DELETE" });
    } catch (cleanupError) {
      console.error("INTEGRATION_CONNECTION_COMPENSATION_FAILED", String(cleanupError?.message || cleanupError));
    }
    throw error;
  }
  return connection;
}

export async function handleIntegrationOAuthCallback(request, env) {
  const callback = readOAuthCallbackParams(request.url);
  if (!callback.ok) {
    return appRedirect(env, {
      integration: "error",
      reason: callback.reason === "provider_denied" ? "provider_denied" : "invalid_callback"
    });
  }
  const { code, state, issuer } = callback;

  let consumed = false;
  let connectionIdToRollback = null;
  let auditContext = null;
  try {
    const stateHash = await sha256(state);
    const rows = await dbRequest(env, "rpc/consume_integration_oauth_transaction", {
      method: "POST",
      body: JSON.stringify({ p_state_hash: stateHash })
    });
    const transactionRow = Array.isArray(rows) ? rows[0] : rows;
    if (!transactionRow || transactionRow.consumed_at == null) {
      throw new Error("OAuth transaction is invalid, expired or already used.");
    }
    consumed = true;
    const providerId = transactionRow.provider_id;
    auditContext = { userId: transactionRow.user_id, providerId };
    if (!OAUTH_PROVIDERS_ALLOWED.has(providerId)) throw new Error("Unsupported OAuth provider.");
    assertOAuthIssuer(providerId, issuer);
    assertCallbackOriginMatches(request.url, transactionRow.redirect_uri);
    const verifierKeyVersion = transactionRow.encryption_key_version || "v1";
    const keyBase64 = requireEncryptionKey(env, verifierKeyVersion);
    const verifier = await decryptCredential({
      ciphertext: transactionRow.code_verifier_ciphertext,
      iv: transactionRow.code_verifier_iv,
      keyBase64,
      keyVersion: verifierKeyVersion,
      userId: transactionRow.user_id,
      connectionId: transactionRow.id,
      providerId,
      tokenKind: "oauth_verifier"
    });
    const config = oauthConfig(providerId, env);
    const tokens = await exchangeOAuthCode({
      providerId,
      code,
      expectedState: state,
      receivedState: state,
      transaction: {
        providerId,
        redirectUri: transactionRow.redirect_uri,
        codeVerifier: verifier,
        expiresAt: new Date(transactionRow.expires_at).getTime()
      },
      clientId: config.clientId,
      clientSecret: config.clientSecret
    });
    const connection = await saveConnectedTokens({
      env, userId: transactionRow.user_id, providerId, tokens
    });
    connectionIdToRollback = connection.id;
    await recordAudit(env, {
      user_id: transactionRow.user_id,
      connection_id: connection.id,
      provider_id: providerId,
      action: "oauth.connect",
      outcome: "success",
      safe_metadata: { granted_scope_count: tokens.scope.length }
    });
    return appRedirect(env, { integration: "connected", provider: providerId });
  } catch (error) {
    if (connectionIdToRollback) {
      try {
        await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionIdToRollback), {
          method: "PATCH",
          body: JSON.stringify({ status: "revoked", updated_at: new Date().toISOString() })
        });
      } catch (disableError) {
        console.error("INTEGRATION_OAUTH_ROLLBACK_DISABLE_FAILED", String(disableError?.message || disableError));
      }
      try {
        // Deleting the parent cascades credential rows; never leave a connected token
        // merely because a separate credential-delete request failed.
        await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionIdToRollback), { method: "DELETE" });
      } catch (cleanupError) {
        console.error("INTEGRATION_OAUTH_ROLLBACK_FAILED", String(cleanupError?.message || cleanupError));
      }
    }
    if (auditContext) {
      try {
        await recordAudit(env, {
          user_id: auditContext.userId,
          connection_id: connectionIdToRollback,
          provider_id: auditContext.providerId,
          action: "oauth.connect",
          outcome: "failure",
          safe_metadata: { transaction_consumed: consumed }
        });
      } catch (auditError) {
        console.error("INTEGRATION_OAUTH_FAILURE_AUDIT_FAILED", String(auditError?.message || auditError));
      }
    }
    console.error("INTEGRATION_OAUTH_CALLBACK_FAILED", String(error?.message || error), { consumed });
    return appRedirect(env, { integration: "error", reason: "connection_failed" });
  }
}

export async function handleIntegrationsApi({ request, env, user, body, cors = {}, isAdmin = false }) {
  const action = String(body?.action || "");
  try {
    if (action === "integrations.catalog") {
      const origin = new URL(request.url).origin;
      const sharedIssue = integrationRateLimitIssue(env) || integrationEncryptionIssue(env);
      return json({
        success: true,
        integrations: INTEGRATION_CATALOG.map(item => {
          if (item.id === "pubmed") return {...item,status:"available",configurationIssue:null};
          if (OAUTH_PROVIDERS_ALLOWED.has(item.id)) {
            const configurationIssue = oauthConfigurationIssue(item.id,env,origin);
            return {...item,status:configurationIssue?"configuration_required":"connectable",configurationIssue};
          }
          if (["supabase","cloudflare"].includes(item.id)) {
            return {...item,status:sharedIssue?"configuration_required":"connectable",configurationIssue:sharedIssue};
          }
          return {...item,configurationIssue:null};
        })
      }, 200, cors);
    }
    if (action === "integrations.admin.status") {
      return json({ success: true, isAdmin: isAdmin === true }, 200, cors);
    }
    if (action === "integrations.connections.list") {
      const rows = await dbRequest(env,
        "integration_connections?select=id,provider_id,display_name,status,granted_permissions,connected_at,last_used_at,created_at&user_id=eq." +
        encodeURIComponent(user.id) + "&order=created_at.desc"
      );
      return json({ success: true, connections: Array.isArray(rows) ? rows : [] }, 200, cors);
    }
    if (action === "integrations.oauth.start") {
      const providerId = String(body.providerId || "");
      if (!OAUTH_PROVIDERS_ALLOWED.has(providerId)) return json({ error: "Bu sağlayıcı OAuth bağlantısını desteklemiyor." }, 400, cors);
      const config = oauthConfig(providerId, env);
      // Remove stale, already-expired OAuth attempts so the transaction table stays bounded.
      const retentionCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      await dbRequest(env,
        "integration_oauth_transactions?expires_at=lt." + encodeURIComponent(retentionCutoff),
        { method: "DELETE" }
      );
      const redirectUri = env.INTEGRATION_OAUTH_REDIRECT_URI;
      if (!redirectUri) throw new Error("OAuth callback URL is not configured.");
      const workerOrigin = new URL(request.url).origin;
      const expectedCallback = workerOrigin + "/integrations/oauth/callback";
      if (redirectUri !== expectedCallback) {
        throw new Error("OAuth callback must be this Worker’s exact HTTPS callback route.");
      }
      assertAllowedRedirect(redirectUri, [expectedCallback]);
      const transaction = await createOAuthTransaction({
        providerId,
        redirectUri,
        redirectAllowlist: [redirectUri]
      });
      const transactionId = crypto.randomUUID();
      const { keyBase64, keyVersion } = activeEncryptionKey(env);
      const encryptedVerifier = await encryptCredential({
        plaintext: transaction.codeVerifier,
        keyBase64,
        keyVersion,
        userId: user.id,
        connectionId: transactionId,
        providerId,
        tokenKind: "oauth_verifier"
      });
      const stateHash = await sha256(transaction.state);
      const authorizationUrl = buildAuthorizationUrl({
        providerId,
        clientId: config.clientId,
        redirectUri: transaction.redirectUri,
        state: transaction.state,
        codeChallenge: transaction.codeChallenge
      });
      const stored = await dbRequest(env, "rpc/create_integration_oauth_transaction", {
        method: "POST",
        body: JSON.stringify({
          p_id: transactionId,
          p_user_id: user.id,
          p_provider_id: providerId,
          p_state_hash: stateHash,
          p_code_verifier_ciphertext: encryptedVerifier.ciphertext,
          p_code_verifier_iv: encryptedVerifier.iv,
          p_encryption_key_version: keyVersion,
          p_redirect_uri: transaction.redirectUri,
          p_expires_at: new Date(transaction.expiresAt).toISOString()
        })
      });
      if (stored !== true && !(Array.isArray(stored) && stored[0] === true)) {
        return json({ error: "Çok fazla bağlantı denemesi yapıldı. 10 dakika sonra tekrar dene." }, 429, cors);
      }
      return json({ success: true, authorizationUrl, expiresInSeconds: 600 }, 200, cors);
    }
    if (action === "integrations.token.connect") {
      const providerId = String(body.providerId || "");
      if (!["supabase", "cloudflare"].includes(providerId)) {
        return json({ error: "Bu servis için API token bağlantısı desteklenmiyor." }, 400, cors);
      }
      const token = typeof body.token === "string" ? body.token.trim() : "";
      if (token.length < 20 || token.length > 4096 || /[\\r\\n\\0]/.test(token)) {
        return json({ error: "API anahtarı biçimi geçersiz. Anahtarı boşluk veya satır sonu olmadan gir." }, 400, cors);
      }
      const limiter = env.INTEGRATION_RATE_LIMITER;
      if (!limiter || typeof limiter.limit !== "function") {
        return json({ error: "Bağlantı güvenlik sınırı yapılandırılmadı." }, 503, cors);
      }
      const limited = await limiter.limit({ key: "token-connect:" + user.id + ":" + providerId });
      if (limited?.success !== true) return json({ error: "Çok fazla bağlantı denemesi yapıldı. Daha sonra tekrar dene." }, 429, cors);

      let displayName = "";
      let grantedPermissions = [];
      if (providerId === "supabase") {
        const response = await fetch("https://api.supabase.com/v1/projects", {
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(12000)
        });
        const raw = await readBoundedResponseText(response, 512 * 1024);
        let projects;
        try { projects = raw ? JSON.parse(raw) : []; } catch { throw new Error("Supabase doğrulaması geçerli JSON döndürmedi."); }
        if (!response.ok || !Array.isArray(projects)) {
          console.warn("INTEGRATION_TOKEN_VERIFY_FAILED", providerId, response.status);
          return json({ error: "Supabase anahtarı doğrulanamadı. Yönetim API erişimi olan bir Personal Access Token kullan." }, 401, cors);
        }
        displayName = "Supabase (" + projects.length + " proje erişimi)";
        grantedPermissions = ["projects.read"];
      } else {
        const response = await fetch("https://api.cloudflare.com/client/v4/user/tokens/verify", {
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(12000)
        });
        const raw = await readBoundedResponseText(response, 256 * 1024);
        let verification;
        try { verification = raw ? JSON.parse(raw) : {}; } catch { throw new Error("Cloudflare doğrulaması geçerli JSON döndürmedi."); }
        if (!response.ok || verification?.success !== true || verification?.result?.status !== "active") {
          console.warn("INTEGRATION_TOKEN_VERIFY_FAILED", providerId, response.status);
          return json({ error: "Cloudflare token doğrulanamadı veya etkin değil." }, 401, cors);
        }
        const accountsResponse = await fetch("https://api.cloudflare.com/client/v4/accounts?per_page=50", {
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(12000)
        });
        const accountsRaw = await readBoundedResponseText(accountsResponse, 512 * 1024);
        let accounts;
        try { accounts = accountsRaw ? JSON.parse(accountsRaw) : {}; } catch { throw new Error("Cloudflare hesap listesi geçerli JSON döndürmedi."); }
        if (!accountsResponse.ok || accounts?.success !== true || !Array.isArray(accounts?.result)) {
          console.warn("INTEGRATION_TOKEN_ACCOUNT_LIST_FAILED", providerId, accountsResponse.status);
          return json({ error: "Token etkin ancak hesapları okuma izni doğrulanamadı. Account Read izni ver." }, 403, cors);
        }
        let workersReadable = false;
        for (const account of accounts.result.slice(0, 10)) {
          const accountId = String(account?.id || "");
          if (!/^[a-f0-9]{32}$/.test(accountId)) continue;
          const workerCheck = await fetch("https://api.cloudflare.com/client/v4/accounts/" + accountId + "/workers/scripts", {
            headers: { Authorization: "Bearer " + token, Accept: "application/json" },
            redirect: "manual",
            signal: AbortSignal.timeout(12000)
          });
          const workerRaw = await readBoundedResponseText(workerCheck, 256 * 1024);
          let workerPayload;
          try { workerPayload = workerRaw ? JSON.parse(workerRaw) : {}; } catch { continue; }
          if (workerCheck.ok && workerPayload?.success === true && Array.isArray(workerPayload?.result)) {
            workersReadable = true;
            break;
          }
        }
        displayName = "Cloudflare (" + accounts.result.length + " hesap erişimi" + (workersReadable ? ", Worker listesi açık" : ", yalnızca hesap bilgileri") + ")";
        grantedPermissions = workersReadable ? ["accounts.read", "workers.read"] : ["accounts.read"];
      }

      const existing = await dbRequest(env,
        "integration_connections?select=id&id=not.is.null&user_id=eq." + encodeURIComponent(user.id) +
        "&provider_id=eq." + encodeURIComponent(providerId) + "&status=eq.connected"
      );
      if (Array.isArray(existing) && existing.length) {
        return json({ error: "Bu servis hesabına zaten bağlı. Önce mevcut bağlantıyı kaldır." }, 409, cors);
      }
      const connectionId = crypto.randomUUID();
      const now = new Date().toISOString();
      const inserted = await dbRequest(env, "integration_connections?select=id,provider_id,display_name,status,granted_permissions,connected_at", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          id: connectionId,
          user_id: user.id,
          provider_id: providerId,
          display_name: displayName,
          status: "connected",
          granted_permissions: grantedPermissions,
          provider_scopes: grantedPermissions,
          provider_account_ref: null,
          connected_at: now,
          updated_at: now
        })
      });
      if (!Array.isArray(inserted) || !inserted[0]?.id) {
        throw new Error("Bağlantı kaydı doğrulanamadı.");
      }
      try {
        const { keyBase64, keyVersion } = activeEncryptionKey(env);
        const encrypted = await encryptCredential({
          plaintext: token,
          keyBase64,
          keyVersion,
          userId: user.id,
          connectionId,
          providerId,
          tokenKind: "access"
        });
        await dbRequest(env, "integration_credentials", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            connection_id: connectionId,
            access_token_ciphertext: encrypted.ciphertext,
            access_token_iv: encrypted.iv,
            encryption_key_version: keyVersion,
            updated_at: now
          })
        });
        await recordAudit(env, {
          user_id: user.id,
          connection_id: connectionId,
          provider_id: providerId,
          action: "token.connect",
          outcome: "success",
          safe_metadata: { permissions: grantedPermissions }
        });
      } catch (saveError) {
        await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(user.id), { method: "DELETE" });
        throw saveError;
      }
      return json({ success: true, connected: true, connection: inserted[0] }, 200, cors);
    }
    if (action === "integrations.connections.disconnect") {
      const connectionId = String(body.connectionId || "");
      if (!/^[0-9a-f-]{36}$/i.test(connectionId)) return json({ error: "Bağlantı kimliği geçersiz." }, 400, cors);
      const rows = await dbRequest(env,
        "integration_connections?id=eq." + encodeURIComponent(connectionId) +
        "&user_id=eq." + encodeURIComponent(user.id) + "&select=id,provider_id",
        { method: "GET" }
      );
      if (!Array.isArray(rows) || !rows.length) return json({ error: "Bağlantı bulunamadı." }, 404, cors);
      const providerId = rows[0].provider_id;

      // Disable invocation before contacting the provider or deleting local secrets.
      await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(user.id), {
        method: "PATCH",
        body: JSON.stringify({ status: "revoked", updated_at: new Date().toISOString() })
      });

      let providerRevocation = "not_supported";
      try {
        const credentialRows = await dbRequest(env,
          "integration_credentials?select=access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,encryption_key_version&connection_id=eq." +
          encodeURIComponent(connectionId)
        );
        const credential = Array.isArray(credentialRows) ? credentialRows[0] : null;
        if (credential && OAUTH_PROVIDERS_ALLOWED.has(providerId)) {
          const keyBase64 = requireEncryptionKey(env, credential.encryption_key_version || "v1");
          const accessToken = credential.access_token_ciphertext && credential.access_token_iv
            ? await decryptCredential({
                ciphertext: credential.access_token_ciphertext,
                iv: credential.access_token_iv,
                keyBase64,
                keyVersion: credential.encryption_key_version,
                userId: user.id,
                connectionId,
                providerId,
                tokenKind: "access"
              })
            : null;
          const refreshToken = credential.refresh_token_ciphertext && credential.refresh_token_iv
            ? await decryptCredential({
                ciphertext: credential.refresh_token_ciphertext,
                iv: credential.refresh_token_iv,
                keyBase64,
                keyVersion: credential.encryption_key_version,
                userId: user.id,
                connectionId,
                providerId,
                tokenKind: "refresh"
              })
            : null;
          const config = providerId === "github" ? oauthConfig(providerId, env) : {};
          const revocation = await revokeOAuthToken({
            providerId,
            accessToken,
            refreshToken,
            clientId: config.clientId,
            clientSecret: config.clientSecret
          });
          providerRevocation = revocation.revoked ? "confirmed" : "not_confirmed";
        } else if (credential) {
          providerRevocation = "not_supported";
        }
      } catch (revocationError) {
        providerRevocation = "failed";
        console.error("INTEGRATION_PROVIDER_REVOCATION_FAILED", providerId, String(revocationError?.message || revocationError));
      }

      // Local credentials are removed even if the provider is unavailable.
      await dbRequest(env, "integration_credentials?connection_id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
      await recordAudit(env, {
        user_id: user.id,
        connection_id: connectionId,
        provider_id: providerId,
        action: "connection.disconnect",
        outcome: "success",
        safe_metadata: { provider_revocation: providerRevocation }
      });
      // Remove the now-revoked metadata row after the audit event is durable.
      await dbRequest(env, "integration_connections?id=eq." + encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(user.id), { method: "DELETE" });
      return json({ success: true, disconnected: true, providerRevocation }, 200, cors);
    }
    if (action === "integrations.mcp.manifests.review") {
      if (isAdmin !== true) return json({ error: "Bu işlem yönetici yetkisi gerektirir." }, 403, cors);
      const allowedHosts = String(env.MCP_ALLOWED_HOSTS || "").split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
      if (!allowedHosts.length) return json({ error: "MCP sunucu alan adı izin listesi yapılandırılmadı." }, 503, cors);
      const requestedStatus = String(body.status || "");
      if (!["pending", "approved", "rejected", "disabled"].includes(requestedStatus)) {
        return json({ error: "MCP inceleme durumu geçersiz." }, 400, cors);
      }
      const validated = validateMcpServerManifest(body.manifest, { allowedHosts });
      const requestedTools = Array.isArray(body.approvedTools) ? body.approvedTools : [];
      if (requestedTools.length > 40 || requestedTools.some(name => typeof name !== "string")) {
        return json({ error: "Onaylanacak MCP araç listesi geçersiz." }, 400, cors);
      }
      const uniqueTools = [...new Set(requestedTools)];
      if (uniqueTools.length !== requestedTools.length ||
          uniqueTools.some(name => !validated.tools.some(tool => tool.name === name))) {
        return json({ error: "Yalnızca manifestte tanımlı araçlar onaylanabilir." }, 400, cors);
      }
      if (requestedStatus === "approved" && !uniqueTools.length) {
        return json({ error: "Onay için en az bir araç seçilmelidir." }, 400, cors);
      }
      const approvedTools = requestedStatus === "approved"
        ? validated.tools.filter(tool => uniqueTools.includes(tool.name))
        : [];
      const saved = await dbRequest(env, "rpc/review_integration_mcp_manifest", {
        method: "POST",
        body: JSON.stringify({
          p_actor_user_id: user.id,
          p_actor_email: user.email,
          p_manifest: validated,
          p_status: requestedStatus,
          p_approved_tools: approvedTools
        })
      });
      return json({ success: true, manifest: saved || null }, 200, cors);
    }
    if (action === "integrations.mcp.manifests.list") {
      const rows = await dbRequest(env,
        "integration_mcp_manifests?select=manifest_id,display_name,approved_tools,manifest&status=eq.approved&order=display_name.asc"
      );
      return json({ success: true, manifests: Array.isArray(rows) ? rows : [] }, 200, cors);
    }
    if (action === "integrations.mcp.connections.create") {
      const manifestId = String(body.manifestId || "");
      if (!/^[a-z][a-z0-9-]{1,48}$/.test(manifestId)) {
        return json({ error: "MCP sunucu kimliği geçersiz." }, 400, cors);
      }
      const limiter = env.INTEGRATION_RATE_LIMITER;
      if (!limiter || typeof limiter.limit !== "function") {
        return json({ error: "MCP bağlantı güvenlik sınırı yapılandırılmadı." }, 503, cors);
      }
      const limited = await limiter.limit({ key: "mcp-connection:" + user.id });
      if (limited?.success !== true) {
        return json({ error: "MCP bağlantı kayıt sınırına ulaşıldı. Daha sonra tekrar dene." }, 429, cors);
      }
      const manifests = await dbRequest(env,
        "integration_mcp_manifests?select=manifest_id,display_name,endpoint&manifest_id=eq." +
        encodeURIComponent(manifestId) + "&status=eq.approved"
      );
      const manifest = Array.isArray(manifests) ? manifests[0] : null;
      if (!manifest) {
        return json({ error: "Bu MCP sunucusu yönetici tarafından onaylanmamış veya devre dışı." }, 403, cors);
      }
      const allowedHosts = String(env.MCP_ALLOWED_HOSTS || "")
        .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
      let endpointHost = "";
      try { endpointHost = new URL(manifest.endpoint).hostname.toLowerCase(); } catch {}
      if (!allowedHosts.length || !endpointHost || !allowedHosts.includes(endpointHost)) {
        return json({ error: "MCP sunucusunun alan adı güncel güvenlik izin listesinde değil." }, 403, cors);
      }
      const connection = await dbRequest(env, "rpc/create_integration_mcp_connection", {
        method: "POST",
        body: JSON.stringify({ p_user_id: user.id, p_manifest_id: manifestId })
      });
      if (!connection || typeof connection !== "object" || connection.provider_id !== "custom-mcp" ||
          connection.user_id !== user.id || connection.status !== "pending") {
        if (connection?.status === "connected" && connection?.user_id === user.id) {
          return json({ success: true, connection, alreadyConnected: true }, 200, cors);
        }
        throw new Error("MCP bağlantı kaydı doğrulanamadı.");
      }
      return json({
        success: true,
        connection,
        status: "pending",
        message: "Sunucu hesabına eklendi. Ağ güvenliği doğrulanana kadar MCP araç çağrıları kapalıdır."
      }, 200, cors);
    }
    if (action === "integrations.mcp.grants.list") {
      const connectionId = String(body.connectionId || "");
      if (!/^[0-9a-f-]{36}$/i.test(connectionId)) {
        return json({ error: "Geçerli bir MCP bağlantısı seçilmelidir." }, 400, cors);
      }
      const owned = await dbRequest(env,
        "integration_connections?select=id,provider_id,status,manifest_id&id=eq." + encodeURIComponent(connectionId) +
        "&user_id=eq." + encodeURIComponent(user.id)
      );
      const connection = Array.isArray(owned) ? owned[0] : null;
      if (!connection || connection.provider_id !== "custom-mcp" || connection.status !== "connected") {
        return json({ error: "Bu MCP bağlantısı hesabına ait değil veya etkin değil." }, 404, cors);
      }
      const grants = await dbRequest(env,
        "integration_mcp_user_grants?select=id,manifest_id,tool_name,permission_id,status,granted_at,revoked_at&user_id=eq." +
        encodeURIComponent(user.id) + "&connection_id=eq." + encodeURIComponent(connectionId) + "&order=created_at.desc"
      );
      return json({ success: true, grants: Array.isArray(grants) ? grants : [] }, 200, cors);
    }
    if (action === "integrations.mcp.grants.update") {
      const connectionId = String(body.connectionId || "");
      const manifestId = String(body.manifestId || "");
      const toolName = String(body.toolName || "");
      if (typeof body.grant !== "boolean") {
        return json({ error: "MCP izin işlemi grant true/false olarak belirtilmelidir." }, 400, cors);
      }
      const grant = body.grant;
      if (!/^[0-9a-f-]{36}$/i.test(connectionId) ||
          !/^[a-z][a-z0-9-]{1,48}$/.test(manifestId) ||
          !/^[a-z][a-z0-9_-]{1,63}$/.test(toolName)) {
        return json({ error: "MCP bağlantısı, sunucu veya araç kimliği geçersiz." }, 400, cors);
      }
      if (grant && body.confirmed !== true) {
        return json({ error: "Bir MCP aracına izin vermek için açık kullanıcı onayı gereklidir." }, 400, cors);
      }
      const limiter = env.INTEGRATION_RATE_LIMITER;
      if (!limiter || typeof limiter.limit !== "function") {
        return json({ error: "MCP izin güvenlik sınırı yapılandırılmadı." }, 503, cors);
      }
      const limited = await limiter.limit({ key: "mcp-grant:" + user.id });
      if (limited?.success !== true) return json({ error: "MCP izin işlemi için hız sınırına ulaşıldı." }, 429, cors);
      const owned = await dbRequest(env,
        "integration_connections?select=id,provider_id,status,manifest_id&id=eq." + encodeURIComponent(connectionId) +
        "&user_id=eq." + encodeURIComponent(user.id)
      );
      const connection = Array.isArray(owned) ? owned[0] : null;
      if (!connection || connection.provider_id !== "custom-mcp" ||
          (grant && (connection.status !== "connected" || connection.manifest_id !== manifestId))) {
        return json({ error: "Bu MCP bağlantısı hesabına ait değil veya etkin değil." }, 404, cors);
      }
      if (grant) {
        const manifestRows = await dbRequest(env,
          "integration_mcp_manifests?select=manifest_id,approved_tools&manifest_id=eq." +
          encodeURIComponent(manifestId) + "&status=eq.approved"
        );
        const approvedManifest = Array.isArray(manifestRows) ? manifestRows[0] : null;
        const approvedTools = Array.isArray(approvedManifest?.approved_tools) ? approvedManifest.approved_tools : [];
        const isApprovedTool = approvedTools.some(item =>
          typeof item === "string" ? item === toolName : item && item.name === toolName
        );
        if (!approvedManifest || !isApprovedTool) {
          return json({ error: "Bu araç yönetici tarafından onaylanmış araç listesinde bulunmuyor." }, 403, cors);
        }
      }
      await dbRequest(env, "rpc/set_integration_mcp_user_grant", {
        method: "POST",
        body: JSON.stringify({
          p_user_id: user.id,
          p_connection_id: connectionId,
          p_manifest_id: manifestId,
          p_tool_name: toolName,
          p_grant: grant,
          p_confirmed: body.confirmed === true
        })
      });
      const permissionId = "mcp:" + manifestId + ":" + toolName;
      return json({ success: true, permissionId, status: grant ? "granted" : "revoked" }, 200, cors);
    }
    if (action === "integrations.mcp.invoke") {
      // Deliberately fail closed: ambient Cloudflare fetch is not a DNS/IP-pinned
      // transport for untrusted MCP endpoints. Re-enable only after a separately
      // reviewed network-boundary service passes dedicated staging validation.
      return json({
        error: "MCP canlı araç çağrıları, DNS/IP sabitlemeli bağımsız ağ geçidi geliştirilip staging ortamında doğrulanana kadar kapalıdır."
      }, 503, cors);
    }
    if (action === "integrations.invoke") {
      const rateLimiter = env.INTEGRATION_RATE_LIMITER;
      // The verified site owner is exempt from AlBiDu application-level
      // integration throttling. Provider authorization, permissions, audit
      // logging and upstream provider limits remain enforced.
      if (!isAdmin && (!rateLimiter || typeof rateLimiter.limit !== "function")) {
        return json({ error: "Eklenti çalıştırma güvenlik sınırı henüz yapılandırılmadı." }, 503, cors);
      }
      const registry = createDefaultAdapterRegistry();
      const gateway = createIntegrationGateway({
        registry,
        loadConnection: async ({ userId, connectionId }) => {
          const rows = await dbRequest(env,
            "integration_connections?select=id,user_id,provider_id,status,granted_permissions&id=eq." +
            encodeURIComponent(connectionId) + "&user_id=eq." + encodeURIComponent(userId)
          );
          return Array.isArray(rows) ? rows[0] || null : null;
        },
        loadCredential: async ({ userId, connectionId }) => {
          const owned = await dbRequest(env,
            "integration_connections?select=id&id=eq." + encodeURIComponent(connectionId) +
            "&user_id=eq." + encodeURIComponent(userId)
          );
          if (!Array.isArray(owned) || !owned.length) return null;
          const rows = await dbRequest(env,
            "integration_credentials?select=access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,encryption_key_version,token_expires_at&connection_id=eq." +
            encodeURIComponent(connectionId)
          );
          return Array.isArray(rows) ? rows[0] || null : null;
        },
        decryptCredential: args => decryptCredential({ ...args, keyBase64: requireEncryptionKey(env, args.keyVersion || "v1") }),
        refreshCredential: async ({ row, userId, connectionId, providerId }) => {
          const lockToken = crypto.randomUUID();
          const lockResult = await dbRequest(env, "rpc/acquire_integration_refresh_lock", {
            method: "POST",
            body: JSON.stringify({
              p_connection_id: connectionId,
              p_lock_token: lockToken,
              p_ttl_seconds: 120
            })
          });
          const lockAcquired = lockResult === true || (Array.isArray(lockResult) && lockResult[0] === true);
          if (!lockAcquired) {
            const latestRows = await dbRequest(env,
              "integration_credentials?select=access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,encryption_key_version,token_expires_at&connection_id=eq." +
              encodeURIComponent(connectionId)
            );
            const latest = Array.isArray(latestRows) ? latestRows[0] : null;
            if (latest?.access_token_ciphertext && latest?.access_token_iv &&
                (!latest.token_expires_at || new Date(latest.token_expires_at).getTime() > Date.now())) {
              return latest;
            }
            throw new Error("Another token refresh is in progress; retry the request shortly.");
          }
          try {
            const latestRows = await dbRequest(env,
              "integration_credentials?select=access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,encryption_key_version,token_expires_at&connection_id=eq." +
              encodeURIComponent(connectionId)
            );
            const currentRow = Array.isArray(latestRows) ? latestRows[0] : null;
            if (!currentRow) throw new Error("Integration credentials disappeared during refresh.");
            if (!currentRow.token_expires_at || new Date(currentRow.token_expires_at).getTime() > Date.now()) {
              return currentRow;
            }
            if (!currentRow.refresh_token_ciphertext || !currentRow.refresh_token_iv) {
              throw new Error("This provider did not issue a refresh token; reconnect is required.");
            }
            const keyBase64 = requireEncryptionKey(env, currentRow.encryption_key_version || "v1");
            const refreshToken = await decryptCredential({
              ciphertext: currentRow.refresh_token_ciphertext,
              iv: currentRow.refresh_token_iv,
              keyBase64,
              keyVersion: currentRow.encryption_key_version,
              userId,
              connectionId,
              providerId,
              tokenKind: "refresh"
            });
            const config = oauthConfig(providerId, env);
            const provider = OAUTH_PROVIDERS[providerId];
            const form = new URLSearchParams({
              grant_type: "refresh_token",
              refresh_token: refreshToken,
              client_id: config.clientId
            });
            if (config.clientSecret) form.set("client_secret", config.clientSecret);
            const response = await fetch(provider.tokenEndpoint, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
              body: form.toString(),
              redirect: "manual",
              signal: AbortSignal.timeout(12000)
            });
            const raw = await readBoundedResponseText(response, 256 * 1024);
            let payload;
            try { payload = raw ? JSON.parse(raw) : {}; } catch { throw new Error("OAuth refresh returned invalid JSON."); }
            if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
              throw new Error("OAuth refresh returned an invalid response.");
            }
            if (!response.ok || payload?.ok === false || typeof payload.access_token !== "string" || payload.access_token.length < 8) {
              throw new Error("OAuth refresh failed; reconnect may be required.");
            }
            const expiresIn = Number(payload.expires_in);
            if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
              throw new Error("OAuth refresh response omitted a valid token expiry.");
            }
            const { keyBase64: activeKeyBase64, keyVersion } = activeEncryptionKey(env);
            const access = await encryptCredential({
              plaintext: payload.access_token,
              keyBase64: activeKeyBase64,
              keyVersion,
              userId,
              connectionId,
              providerId,
              tokenKind: "access"
            });
            let rotatedRefresh = null;
            if (typeof payload.refresh_token === "string" && payload.refresh_token.length >= 8) {
              rotatedRefresh = await encryptCredential({
                plaintext: payload.refresh_token,
                keyBase64: activeKeyBase64,
                keyVersion,
                userId,
                connectionId,
                providerId,
                tokenKind: "refresh"
              });
            }
            const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
            const patch = {
              access_token_ciphertext: access.ciphertext,
              access_token_iv: access.iv,
              encryption_key_version: keyVersion,
              token_expires_at: tokenExpiresAt,
              updated_at: new Date().toISOString()
            };
            if (rotatedRefresh) {
              patch.refresh_token_ciphertext = rotatedRefresh.ciphertext;
              patch.refresh_token_iv = rotatedRefresh.iv;
            }
            await dbRequest(env, "integration_credentials?connection_id=eq." + encodeURIComponent(connectionId), {
              method: "PATCH",
              body: JSON.stringify(patch)
            });
            await recordAudit(env, {
              user_id: userId,
              connection_id: connectionId,
              provider_id: providerId,
              action: "oauth.token.refresh",
              outcome: "success",
              safe_metadata: { refresh_token_rotated: Boolean(rotatedRefresh) }
            });
            return {
              ...currentRow,
              access_token_ciphertext: access.ciphertext,
              access_token_iv: access.iv,
              refresh_token_ciphertext: rotatedRefresh?.ciphertext || currentRow.refresh_token_ciphertext,
              refresh_token_iv: rotatedRefresh?.iv || currentRow.refresh_token_iv,
              encryption_key_version: keyVersion,
              token_expires_at: tokenExpiresAt
            };
          } finally {
            try {
              await dbRequest(env, "rpc/release_integration_refresh_lock", {
                method: "POST",
                body: JSON.stringify({
                  p_connection_id: connectionId,
                  p_lock_token: lockToken
                })
              });
            } catch (releaseError) {
              console.error("INTEGRATION_REFRESH_LOCK_RELEASE_FAILED", String(releaseError?.message || releaseError));
            }
          }
        },
        recordAudit: row => recordAudit(env, row),
        rateLimit: async ({ userId, providerId, toolName, scope }) => {
          if (isAdmin) return true;
          const key = scope === "tool"
            ? "tool:" + userId + ":" + providerId + ":" + toolName
            : "user:" + userId + ":" + providerId;
          const result = await rateLimiter.limit({ key });
          return result?.success === true;
        }
      });
      const input = body.input === undefined ? {} : body.input;
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        return json({ error: "Eklenti girdisi nesne biçiminde olmalı." }, 400, cors);
      }
      if (JSON.stringify(input).length > 12000) {
        return json({ error: "Eklenti girdisi 12 KB sınırını aşıyor." }, 413, cors);
      }
      const result = await gateway.invoke({
        userId: user.id,
        connectionId: body.connectionId,
        providerId: body.providerId,
        toolName: body.toolName,
        input
      });
      return json({ success: true, result }, 200, cors);
    }
    return json({ error: "Bilinmeyen entegrasyon işlemi." }, 400, cors);
  } catch (error) {
    console.error("INTEGRATION_API_ERROR", action, String(error?.message || error));
    return json({ error: String(error?.message || "Integration request failed.").slice(0, 240) }, 503, cors);
  }
}
