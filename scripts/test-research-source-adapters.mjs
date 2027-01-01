import assert from "node:assert/strict";
import {
  isBiomedicalQuery, isScienceOrTechnologyQuery, searchOpenAlex, searchPubMed, searchArxiv
} from "../worker/src/research-source-adapters.mjs";

assert.equal(isBiomedicalQuery("Yeni kanser tedavileri ve klinik araştırmalar"), true);
assert.equal(isBiomedicalQuery("COVID vaccine effectiveness"), true);
assert.equal(isBiomedicalQuery("Satınalma departmanı bütçe planı"), false);
assert.equal(isScienceOrTechnologyQuery("Kuantum bilgisayarlar ve yapay zeka"), true);
assert.equal(isScienceOrTechnologyQuery("İstanbul'da restoran önerisi"), false);

const openAlex = await searchOpenAlex({
  query: "climate change",
  fetchJson: async url => {
    assert.match(url, /api\.openalex\.org\/works/);
    return { results: [{
      id: "https://openalex.org/W123", doi: "https://doi.org/10.1000/test",
      title: "Climate change impacts", publication_year: 2024, type: "article",
      cited_by_count: 12, primary_location: { source: { display_name: "Example Journal" } },
      authorships: [{ author: { display_name: "A. Researcher" } }],
      abstract_inverted_index: { Climate: [0], change: [1], impacts: [2], ecosystems: [3] },
      open_access: { is_oa: true }
    }] };
  }
});
assert.equal(openAlex.length, 1);
assert.equal(openAlex[0].doi, "10.1000/test");
assert.match(openAlex[0].content, /Climate change impacts ecosystems/);
assert.equal(openAlex[0].peerReviewVerified, false);

const pubmedCalls = [];
const pubmed = await searchPubMed({
  query: "cancer treatment",
  fetchJson: async url => {
    pubmedCalls.push(url);
    return { esearchresult: { idlist: ["123456"] } };
  },
  fetchText: async url => {
    pubmedCalls.push(url);
    return '<PubmedArticle><MedlineCitation><PMID>123456</PMID><Article><ArticleTitle>New cancer therapy</ArticleTitle><Journal><JournalIssue><PubDate><Year>2025</Year><Month>Jan</Month></PubDate></JournalIssue></Journal><Abstract><AbstractText Label="BACKGROUND">Clinical study abstract.</AbstractText></Abstract><AuthorList><Author><LastName>Smith</LastName><Initials>J</Initials></Author></AuthorList></Article></MedlineCitation><PubmedData><ArticleIdList><ArticleId IdType="doi">10.1000/pubmed</ArticleId></ArticleIdList></PubmedData></PubmedArticle>';
  }
});
assert.equal(pubmed.length, 1);
assert.equal(pubmed[0].pmid, "123456");
assert.equal(pubmed[0].date, "2025-Jan");
assert.match(pubmed[0].content, /Clinical study abstract/);
assert.equal(pubmed[0].peerReviewVerified, false);
assert.equal(pubmedCalls.length, 2);

const arxiv = await searchArxiv({
  query: "quantum computing",
  fetchText: async url => {
    assert.match(url, /export\.arxiv\.org\/api\/query/);
    return '<feed><entry><id>https://arxiv.org/abs/2401.12345v2</id><title>Quantum systems</title><summary>We study quantum systems.</summary><published>2024-01-10T00:00:00Z</published><author><name>Jane Doe</name></author></entry></feed>';
  }
});
assert.equal(arxiv.length, 1);
assert.equal(arxiv[0].arxivId, "2401.12345v2");
assert.equal(arxiv[0].sourceType, "preprint");
assert.equal(arxiv[0].peerReviewVerified, false);
console.log("RESEARCH_SOURCE_ADAPTER_TESTS_PASSED: OpenAlex, PubMed, arXiv and domain routing");
