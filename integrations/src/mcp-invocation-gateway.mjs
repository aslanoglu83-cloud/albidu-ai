import { createMcpTransport } from "./mcp-transport.mjs";
import { authorizeMcpToolInvocation } from "./mcp-authorization.mjs";

export function createMcpInvocationGateway({
  loadConnection, loadApprovedManifest, loadUserGrant, rateLimit,
  createGuardedFetch, recordAudit, now = () => Date.now()
} = {}) {
  for (const [name, fn] of Object.entries({
    loadConnection, loadApprovedManifest, loadUserGrant, rateLimit, createGuardedFetch, recordAudit
  })) if (typeof fn !== "function") throw new TypeError("MCP gateway requires " + name + "().");

  return Object.freeze({
    async invoke({ userId, connectionId, manifestId, toolName, args = {} }) {
      const startedAt = now();
      const requestId = crypto.randomUUID();
      let outcome = "denied";
      let authorized = null;
      let egressStarted = false;
      try {
        if (![userId, connectionId, manifestId, toolName].every(v => typeof v === "string" && v)) {
          throw new Error("Authenticated user, connection, manifest and tool are required.");
        }
        const connection = await loadConnection({ userId, connectionId });
        const row = await loadApprovedManifest({ manifestId });
        const grant = await loadUserGrant({ userId, connectionId, manifestId, toolName });
        if (!row || row.status !== "approved" || typeof row.reviewed_by !== "string" || !row.reviewed_by) {
          throw new Error("MCP manifest is not administrator-approved.");
        }
        if (!Array.isArray(row.approved_tools) || !row.approved_tools.length || row.approved_tools.length > 40) {
          throw new Error("MCP manifest has no valid administrator-approved tools.");
        }
        const manifest = { version: "1", id: row.manifest_id, name: row.display_name, endpoint: row.endpoint, tools: row.approved_tools };
        const approvedManifest = { id: row.manifest_id, status: row.status, reviewed_by_admin: true, tools: row.approved_tools };
        authorized = await authorizeMcpToolInvocation({
          userId, connection, approvedManifest, toolName, userGrant: grant, rateLimit, now
        });

        // Persist the authorization decision before any external network contact.
        // If this write fails, invocation remains blocked and the audit trail still
        // contains the last durable decision rather than an unrecorded tool call.
        await recordAudit({
          user_id: userId, connection_id: connectionId, provider_id: "custom-mcp",
          action: "mcp.tool.invoke", permission: authorized.permissionId,
          outcome: "allowed", request_id: requestId,
          safe_metadata: {
            manifest_id: manifestId, tool_name: toolName,
            stage: "preflight", egress_started: false
          }
        });

        // Mandatory network-boundary guard. There is deliberately no global-fetch fallback.
        egressStarted = true;
        const guardedFetch = await createGuardedFetch({ endpoint: manifest.endpoint, manifestId, connectionId, userId });
        if (typeof guardedFetch !== "function") throw new Error("MCP egress guard did not provide a guarded fetch implementation.");
        const transport = createMcpTransport({
          guardedFetch,
          allowedHosts: [new URL(manifest.endpoint).hostname],
          now
        });
        const discovered = await transport.discover(manifest);
        if (!discovered.tools.some(tool => tool.name === toolName)) {
          throw new Error("MCP server tool discovery did not match the approved tool.");
        }
        const called = await transport.call({ manifest, sessionId: discovered.sessionId, toolName, args });
        outcome = "success";
        return Object.freeze({
          authorization: authorized, result: called.result,
          receivedAt: called.receivedAt, resultBytes: called.bytes
        });
      } catch (error) {
        outcome = egressStarted ? "failure" : "denied";
        throw error;
      } finally {
        await recordAudit({
          userId, connectionId: connectionId || null, providerId: "custom-mcp",
          action: "mcp.tool.invoke", permission: authorized?.permissionId || null,
          outcome, requestId,
          safe_metadata: {
            manifest_id: manifestId || null, tool_name: toolName || null,
            egress_started: egressStarted, duration_ms: Math.max(0, now() - startedAt)
          }
        });
      }
    }
  });
}
