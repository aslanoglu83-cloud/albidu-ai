// Provider-side OAuth revocation. Runs only in the Worker; tokens are never logged.
import {readBoundedResponseText} from "./response-utils.mjs";
const timeoutSignal = ms => AbortSignal.timeout(ms);

async function readJson(response) {
  const raw = await readBoundedResponseText(response, 256 * 1024);
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch { throw new Error("OAuth revocation returned an invalid provider response."); }
}

export async function revokeOAuthToken({
  providerId,
  accessToken,
  refreshToken = null,
  clientId = null,
  clientSecret = null,
  fetchImpl = globalThis.fetch
}) {
  if (typeof fetchImpl !== "function") throw new Error("Fetch implementation unavailable.");
  if (providerId === "google-workspace") {
    const token = refreshToken || accessToken;
    if (!token) return { supported: true, revoked: false, reason: "missing_token" };
    const response = await fetchImpl("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: new URLSearchParams({ token }).toString(),
      redirect: "manual",
      signal: timeoutSignal(8000)
    });
    if (response.ok) return { supported: true, revoked: true };
    if (response.status === 400) {
      const payload = await readJson(response);
      if (payload.error === "invalid_token") {
        return { supported: true, revoked: true, alreadyInactive: true };
      }
    }
    throw new Error("Google OAuth revocation failed with HTTP " + response.status + ".");
  }

  if (providerId === "github") {
    if (!accessToken || !clientId || !clientSecret) {
      return { supported: true, revoked: false, reason: "missing_revocation_credentials" };
    }
    const basic = btoa(clientId + ":" + clientSecret);
    const response = await fetchImpl(
      "https://api.github.com/applications/" + encodeURIComponent(clientId) + "/grant",
      {
        method: "DELETE",
        headers: {
          Authorization: "Basic " + basic,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ access_token: accessToken }),
        redirect: "manual",
      signal: timeoutSignal(8000)
      }
    );
    if (response.ok) return { supported: true, revoked: true };
    throw new Error("GitHub OAuth revocation failed with HTTP " + response.status + ".");
  }

  if (providerId === "slack") {
    if (!accessToken) return { supported: true, revoked: false, reason: "missing_token" };
    const response = await fetchImpl("https://slack.com/api/auth.revoke", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body: "",
      redirect: "manual",
      signal: timeoutSignal(8000)
    });
    const payload = await readJson(response);
    if (response.ok && payload.ok === true) return { supported: true, revoked: true };
    if (payload.error === "token_revoked") return { supported: true, revoked: true, alreadyInactive: true };
    throw new Error("Slack OAuth revocation was not confirmed.");
  }

  return { supported: false, revoked: false, reason: "provider_not_supported" };
}
