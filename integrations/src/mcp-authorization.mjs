// User-scoped authorization policy for administrator-approved MCP tools.
// This module is deliberately transport- and database-agnostic; callers must supply
// trusted records loaded server-side, never browser-provided grants or manifests.
const ID = /^[a-z][a-z0-9-]{1,48}$/;
const TOOL = /^[a-z][a-z0-9_-]{1,63}$/;

function requireString(value, label, max = 128) {
  if (typeof value !== "string" || !value || value.length > max) {
    throw new Error(label + " is invalid.");
  }
  return value;
}

export function resolveMcpPermissionId(manifestId, toolName) {
  requireString(manifestId, "MCP manifest ID", 49);
  requireString(toolName, "MCP tool name", 64);
  if (!ID.test(manifestId) || !TOOL.test(toolName)) {
    throw new Error("MCP permission identifier contains an invalid component.");
  }
  return "mcp:" + manifestId + ":" + toolName;
}

export async function authorizeMcpToolInvocation({
  userId,
  connection,
  approvedManifest,
  toolName,
  userGrant,
  rateLimit,
  now = () => Date.now()
}) {
  requireString(userId, "Authenticated user ID", 256);
  if (!connection || typeof connection !== "object") {
    throw new Error("An MCP connection is required.");
  }
  if (connection.user_id !== userId) {
    throw new Error("MCP connection does not belong to the authenticated user.");
  }
  requireString(connection.id, "MCP connection ID", 128);
  if (connection.provider_id !== "custom-mcp" || connection.status !== "connected") {
    throw new Error("MCP connection is not active.");
  }
  if (typeof connection.manifest_id !== "string" || !connection.manifest_id ||
      !approvedManifest || connection.manifest_id !== approvedManifest.id) {
    throw new Error("MCP connection is not bound to the approved manifest.");
  }
  if (!approvedManifest || typeof approvedManifest !== "object" ||
      approvedManifest.status !== "approved" ||
      approvedManifest.reviewed_by_admin !== true) {
    throw new Error("MCP server manifest has not been approved by an administrator.");
  }
  requireString(approvedManifest.id, "Approved MCP manifest ID", 49);
  const manifestTool = Array.isArray(approvedManifest.tools)
    ? approvedManifest.tools.find((tool) => tool && tool.name === toolName)
    : null;
  if (!manifestTool) {
    throw new Error("MCP tool is not present in the approved manifest.");
  }
  const permissionId = resolveMcpPermissionId(approvedManifest.id, toolName);
  if (!userGrant || userGrant.user_id !== userId ||
      userGrant.connection_id !== connection.id ||
      userGrant.permission_id !== permissionId ||
      userGrant.status !== "granted") {
    throw new Error("The user has not granted permission for this MCP tool.");
  }
  if (typeof rateLimit !== "function") {
    throw new Error("MCP rate limiter is unavailable; invocation is denied.");
  }
  const startedAt = now();
  // Two independent limits are mandatory. A missing/false result fails closed.
  const userAllowed = await rateLimit({
    scope: "user",
    userId,
    connectionId: connection.id,
    manifestId: approvedManifest.id,
    toolName
  });
  if (userAllowed !== true) throw new Error("MCP user rate limit exceeded.");
  const toolAllowed = await rateLimit({
    scope: "tool",
    userId,
    connectionId: connection.id,
    manifestId: approvedManifest.id,
    toolName
  });
  if (toolAllowed !== true) throw new Error("MCP tool rate limit exceeded.");
  return Object.freeze({
    userId,
    connectionId: connection.id,
    manifestId: approvedManifest.id,
    toolName,
    permissionId,
    authorizedAt: now(),
    authorizationLatencyMs: Math.max(0, now() - startedAt)
  });
}
