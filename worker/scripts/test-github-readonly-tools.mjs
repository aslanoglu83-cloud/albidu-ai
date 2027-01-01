import assert from "node:assert/strict";
import { createGitHubAdapter } from "../../integrations/src/provider-adapters.mjs";
import { requiredPermission } from "../../integrations/src/integration-gateway.mjs";

const calls = [];
const adapter = createGitHubAdapter({
  fetchImpl: async (url, init) => {
    calls.push({ url: String(url), init });
    const payload = String(url).includes("/contents/src/lib.js")
      ? { type: "file", name: "lib.js", encoding: "base64", content: Buffer.from("export const ok = true;").toString("base64") }
      : [{ type: "dir", name: "src", path: "src" }];
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/vnd.github+json" }
    });
  }
});

const context = { credentials: { accessToken: "gho_test_token_123" } };
const root = await adapter.invoke({
  toolName: "list_repository_contents",
  input: { owner: "aslanoglu83-cloud", repo: "albidu-ai", path: "" },
  context
});
assert.equal(root[0].path, "src");
assert.match(calls[0].url, /repos\\/aslanoglu83-cloud\\/albidu-ai\/contents$/);
assert.equal(calls[0].init.headers.Authorization, "Bearer gho_test_token_123");

await adapter.invoke({
  toolName: "list_repository_contents",
  input: { owner: "aslanoglu83-cloud", repo: "albidu-ai", path: "src", ref: "main" },
  context
});
assert.match(calls[1].url, /contents\/src\?ref=main$/);

const file = await adapter.invoke({
  toolName: "get_repository_file",
  input: { owner: "aslanoglu83-cloud", repo: "albidu-ai", path: "src/lib.js" },
  context
});
assert.equal(Buffer.from(file.content, "base64").toString("utf8"), "export const ok = true;");
assert.equal(requiredPermission("github", "list_repository_contents"), "repo.read.public");
assert.equal(requiredPermission("github", "get_repository_file"), "repo.read.public");

await assert.rejects(() => adapter.invoke({
  toolName: "list_repository_contents",
  input: { owner: "aslanoglu83-cloud", repo: "albidu-ai", path: "../secrets" },
  context
}), /Invalid GitHub repository path/);
await assert.rejects(() => adapter.invoke({
  toolName: "get_repository_file",
  input: { owner: "aslanoglu83-cloud", repo: "albidu-ai", path: "/etc/passwd" },
  context
}), /Invalid GitHub repository path/);
assert.equal(calls.length, 3, "Invalid paths must be rejected before any provider request");

console.log("GitHub read-only repository browser: 10 assertions passed.");
