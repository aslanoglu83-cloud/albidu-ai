const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, mode = "json") {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "AlBiDuAI-Research-Smoke/1.0",
          "Accept": mode === "json" ? "application/json" : "application/atom+xml, application/xml, text/xml"
        },
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return mode === "json" ? await response.json() : await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(attempt * 1000);
    }
  }
  throw lastError;
}

const checks = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, status: "PASS", detail: String(detail || "response schema valid") });
    console.log("PASS", name, detail || "");
  } catch (error) {
    checks.push({ name, status: "FAIL", detail: String(error?.message || error) });
    console.error("FAIL", name, error?.message || error);
  }
}

await check("OpenAlex", async () => {
  const url = "https://api.openalex.org/works?search=climate%20change&per-page=1";
  const data = await request(url);
  if (!Array.isArray(data?.results) || !data.results[0]?.id || !data.results[0]?.title) {
    throw new Error("Unexpected OpenAlex works response");
  }
  return "work metadata received";
});

await check("Crossref", async () => {
  const url = "https://api.crossref.org/works?query=climate%20change&rows=1";
  const data = await request(url);
  if (!Array.isArray(data?.message?.items) || !data.message.items[0]?.title?.[0]) {
    throw new Error("Unexpected Crossref response");
  }
  return "bibliographic metadata received";
});

await check("Europe PMC", async () => {
  const url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=malaria&format=json&pageSize=1&resultType=core";
  const data = await request(url);
  if (!Array.isArray(data?.resultList?.result)) throw new Error("Unexpected Europe PMC response");
  return "biomedical result list received";
});

await check("PubMed E-utilities", async () => {
  const searchUrl = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=cancer&retmax=1&retmode=json";
  const search = await request(searchUrl);
  const id = search?.esearchresult?.idlist?.[0];
  if (!id) throw new Error("PubMed ESearch returned no PMID");
  const fetchUrl = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=" + encodeURIComponent(id) + "&rettype=abstract&retmode=xml";
  const xml = await request(fetchUrl, "text");
  if (!xml.includes("<PubmedArticle")) throw new Error("PubMed EFetch returned no PubmedArticle");
  return "ESearch + EFetch passed";
});

await check("arXiv", async () => {
  const url = "https://export.arxiv.org/api/query?search_query=all%3Aquantum&start=0&max_results=1";
  const xml = await request(url, "text");
  if (!xml.includes("<entry>") || !xml.includes("<id>")) throw new Error("Unexpected arXiv Atom response");
  return "Atom entry received";
});

await check("Wikipedia", async () => {
  const url = "https://tr.wikipedia.org/w/api.php?action=query&list=search&srsearch=" + encodeURIComponent("iklim değişikliği") + "&format=json&utf8=1";
  const data = await request(url);
  if (!Array.isArray(data?.query?.search)) throw new Error("Unexpected Wikipedia response");
  return "search response received";
});

console.log("RESEARCH_SOURCE_SMOKE_SUMMARY", JSON.stringify(checks));
if (checks.some(item => item.status === "FAIL")) process.exitCode = 1;
