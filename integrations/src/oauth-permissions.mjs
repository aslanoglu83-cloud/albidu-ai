export function permissionsFromOAuthScopes(providerId, scopes = []) {
  const granted = new Set();
  const scopeSet = new Set(Array.isArray(scopes) ? scopes : []);
  if (providerId === "google-workspace") {
    if (scopeSet.has("openid") || scopeSet.has("profile") || scopeSet.has("email")) granted.add("profile.read");
    if (scopeSet.has("https://www.googleapis.com/auth/gmail.readonly")) granted.add("gmail.read");
    if (scopeSet.has("https://www.googleapis.com/auth/drive.metadata.readonly")) granted.add("drive.files.read");
    if (scopeSet.has("https://www.googleapis.com/auth/calendar.events.readonly")) granted.add("calendar.read");
  } else if (providerId === "github") {
    if (scopeSet.has("read:user")) {
      granted.add("profile.read");
      granted.add("repo.read.public");
      granted.add("actions.read.public");
    }
  } else if (providerId === "slack") {
    // auth.test is an identity check and does not require users:read.
    granted.add("workspace.read");
    if (scopeSet.has("channels:read")) granted.add("channels.read");
    if (scopeSet.has("channels:history") || scopeSet.has("groups:history")) granted.add("messages.read");
  } else if (providerId === "dropbox") {
    if (scopeSet.has("account_info.read")) granted.add("account.read");
    if (scopeSet.has("files.metadata.read")) granted.add("files.metadata.read");
  }
  return [...granted];
}
