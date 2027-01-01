// Server-side iyzico payment API. Checkout remains disabled unless explicitly enabled.
export async function handleIyzicoInitialize() {
  return new Response(JSON.stringify({ error: "Payments are not enabled." }), {
    status: 503,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export async function handleIyzicoCallback() {
  return new Response(null, { status: 303, headers: { Location: "https://aslanoglu83-cloud.github.io/albidu-ai/" } });
}
