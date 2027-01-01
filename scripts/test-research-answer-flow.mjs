import assert from "node:assert/strict";
import worker from "../worker/src/index.js";

const originalFetch = globalThis.fetch;
const calls = [];
const sourceText = "The Eiffel Tower was completed in 1889 and opened to the public in 1889.";

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  calls.push(url);

  if (url.includes("/auth/v1/user")) {
    return new Response(JSON.stringify({
      id: "00000000-0000-4000-8000-000000000001",
      email: "reader@example.com"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (url.includes("/rest/v1/user_settings")) {
    return new Response(JSON.stringify([{ settings: { memory: false } }]), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  }
  if (url.includes("api.tavily.com/search")) {
    return new Response(JSON.stringify({
      results: [{
        title: "Eiffel Tower history",
        url: "https://example.org/eiffel-history",
        content: sourceText,
        published_date: "2024-01-01"
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (url.includes("wikipedia.org")) {
    return new Response(JSON.stringify({ query: { search: [] } }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  }
  if (url.includes("api.crossref.org")) {
    return new Response(JSON.stringify({ message: { items: [] } }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  }
  if (url.includes("api.openalex.org")) {
    return new Response(JSON.stringify({ results: [] }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  }
  throw new Error("Unexpected outbound request: " + url);
};

const aiCalls = [];
const AI = {
  run: async (_model, options) => {
    aiCalls.push(options);
    const schema = options.response_format?.json_schema;
    if (schema?.properties?.results) {
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              results: [{
                id: 1,
                category: "direct",
                reason: "The source directly states the completion year.",
                evidence: "completed in 1889"
              }],
              conflicts: []
            })
          }
        }]
      };
    }
    if (schema?.properties?.claims) {
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              claims: [
                {
                  text: "The Eiffel Tower was completed in 1889.",
                  evidence: [{ sourceNumber: 1, excerpt: sourceText }]
                },
                {
                  text: "The Eiffel Tower is located in Berlin.",
                  evidence: [{ sourceNumber: 1, excerpt: "The Eiffel Tower is located in Berlin." }]
                }
              ],
              limitations: []
            })
          }
        }]
      };
    }
    throw new Error("Unexpected AI call schema");
  }
};

try {
  const response = await worker.fetch(
    new Request("https://worker.test/", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-access-token",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: "What year was the Eiffel Tower completed?",
        userMessage: "What year was the Eiffel Tower completed?",
        history: [],
        memory: ""
      })
    }),
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      ADMIN_EMAIL: "admin@example.com",
      TAVILY_API_KEY: "test-tavily-key",
      AI
    },
    { waitUntil: promise => promise }
  );

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /text\/event-stream/i);
  const body = await response.text();
  assert.match(body, /The Eiffel Tower was completed in 1889\./);
  assert.match(body, /\[1\]/);
  assert.doesNotMatch(body, /located in Berlin/);
  assert.match(body, /1 desteklenmeyen/);
  assert.ok(calls.some(url => url.includes("api.tavily.com/search")));
  assert.ok(aiCalls.some(options => options.response_format?.json_schema?.properties?.claims));

  console.log("RESEARCH_ANSWER_FLOW_TESTS_PASSED: valid cited claim retained; unsupported claim withheld");
} finally {
  globalThis.fetch = originalFetch;
}
