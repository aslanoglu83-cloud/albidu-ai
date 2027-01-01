const normalize = value => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o")
  .replace(/ş/g, "s").replace(/ü/g, "u");

const decodeXml = value => String(value ?? "")
  .replace(/<[^>]*>/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"')
  .replace(/&apos;|&#39;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
  .replace(/\s+/g, " ")
  .trim();

export function isBiomedicalQuery(query) {
  const q = normalize(query);
  return /\b(health|healthcare|medical|medicine|biomedical|clinical|patient|disease|disorder|diagnos|treatment|therapy|drug|medication|pharma|cancer|tumou?r|covid|coronavirus|virus|vaccine|vaccination|infection|epidemiolog|genom|gene|protein|cell|nutrition|vitamin|diabetes|cardiovascular|mental health|public health|saglik|tip|hastalik|ilac|tedavi|klinik|hasta|kanser|asi|virus|bulasici|enfeksiyon|epidemiyoloji|genetik|beslenme|diyabet|kalp|ruh sagligi|salud|medicina|enfermedad|tratamiento|vacuna|sante|maladie|traitement|impfstoff|krankheit|behandlung)\b/i.test(q);
}

export function isScienceOrTechnologyQuery(query) {
  const q = normalize(query);
  return /\b(science|scientific|physics|chemistry|biology|mathematics|astronomy|space|quantum|artificial intelligence|machine learning|deep learning|computer science|software|robotics|engineering|climate|geology|earth science|nasa|scientific paper|arxiv|bilim|bilimsel|fizik|kimya|biyoloji|matematik|astronomi|uzay|kuantum|yapay zeka|makine ogrenmesi|derin ogrenme|bilgisayar bilimi|yazilim|robotik|muhendislik|iklim|jeoloji|yer bilimi)\b/i.test(q);
}

function reconstructAbstract(index) {
  if (!index || typeof index !== "object" || Array.isArray(index)) return "";
  const positions = [];
  for (const [word, offsets] of Object.entries(index)) {
    if (!Array.isArray(offsets)) continue;
    for (const offset of offsets) {
      if (Number.isInteger(offset) && offset >= 0 && offset < 12000) positions[offset] = word;
    }
  }
  return positions.filter(Boolean).join(" ").slice(0, 2400);
}

export async function searchOpenAlex({ query, fetchJson }) {
  if (typeof fetchJson !== "function") throw new TypeError("fetchJson gereklidir.");
  const url = new URL("https://api.openalex.org/works");
  url.search = new URLSearchParams({
    search: String(query || "").slice(0, 300),
    "per-page": "8",
    select: "id,doi,title,publication_year,authorships,primary_location,abstract_inverted_index,type,cited_by_count,open_access"
  }).toString();
  const data = await fetchJson(url.toString(), {
    headers: { "User-Agent": "AlBiDuAI/1.0 (open scholarly metadata search)" }
  }, 12000);
  return (Array.isArray(data?.results) ? data.results : []).slice(0, 8).map(item => {
    const doi = String(item.doi || "").replace(/^https?:\/\/doi\.org\//i, "");
    const authors = (item.authorships || []).slice(0, 5)
      .map(row => row?.author?.display_name).filter(Boolean).join(", ");
    const venue = item.primary_location?.source?.display_name || "";
    const abstract = reconstructAbstract(item.abstract_inverted_index);
    return {
      type: "OpenAlex akademik eser metadata kaydı (hakemlilik ayrıca doğrulanmadı)",
      sourceType: "scholarly_metadata",
      isAcademic: true,
      peerReviewVerified: false,
      verification: "OpenAlex bibliyografik kayıt eşleşmesi bulundu; tam metin, içerik doğruluğu ve hakemlilik ayrıca doğrulanmadı.",
      title: String(item.title || "Başlıksız akademik kayıt").slice(0, 500),
      url: doi ? "https://doi.org/" + doi : String(item.id || ""),
      date: item.publication_year ? String(item.publication_year) : "Belirtilmemiş",
      doi,
      content: [
        abstract ? "Özet: " + abstract : "Özet OpenAlex kaydında bulunamadı.",
        authors ? "Yazarlar: " + authors : "",
        venue ? "Yayın yeri: " + venue : "",
        item.type ? "Kayıt türü: " + item.type : "",
        Number.isFinite(item.cited_by_count) ? "Atıf sayısı: " + item.cited_by_count : "",
        item.open_access?.is_oa === true ? "Açık erişim: Evet (OpenAlex metadata)" : ""
      ].filter(Boolean).join(". ").slice(0, 3000)
    };
  }).filter(item => item.url && item.title);
}

const getXmlTag = (xml, tag) => {
  const match = String(xml || "").match(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)</" + tag + ">", "i"));
  return match ? decodeXml(match[1]) : "";
};

export async function searchPubMed({ query, fetchJson, fetchText }) {
  if (typeof fetchJson !== "function" || typeof fetchText !== "function") {
    throw new TypeError("PubMed için fetchJson ve fetchText gereklidir.");
  }
  const searchUrl = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi");
  searchUrl.search = new URLSearchParams({
    db: "pubmed", term: String(query || "").slice(0, 300),
    retmax: "6", retmode: "json", sort: "relevance"
  }).toString();
  const search = await fetchJson(searchUrl.toString(), {}, 12000);
  const ids = (search?.esearchresult?.idlist || []).filter(Boolean).slice(0, 6);
  if (!ids.length) return [];

  const fetchUrl = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi");
  fetchUrl.search = new URLSearchParams({
    db: "pubmed", id: ids.join(","), rettype: "abstract", retmode: "xml"
  }).toString();
  const xml = await fetchText(fetchUrl.toString(), {}, 15000);
  const articles = [...String(xml || "").matchAll(/<PubmedArticle\b[\s\S]*?<\/PubmedArticle>/gi)];
  return articles.slice(0, 6).map(match => {
    const article = match[0];
    const pmid = getXmlTag(article, "PMID");
    const title = getXmlTag(article, "ArticleTitle");
    const medlineDate = getXmlTag(article, "MedlineDate");
    const year = getXmlTag(article, "Year") || medlineDate.match(/\b(?:19|20)\d{2}\b/)?.[0] || "";
    const month = getXmlTag(article, "Month");
    const day = getXmlTag(article, "Day");
    const abstractParts = [...article.matchAll(/<AbstractText\b([^>]*)>([\s\S]*?)<\/AbstractText>/gi)]
      .map(part => {
        const label = part[1].match(/\bLabel="([^"]+)"/i)?.[1] || "";
        return (label ? label + ": " : "") + decodeXml(part[2]);
      }).filter(Boolean);
    const doiMatch = article.match(/<ArticleId\b[^>]*IdType="doi"[^>]*>([\s\S]*?)<\/ArticleId>/i);
    const doi = doiMatch ? decodeXml(doiMatch[1]) : "";
    const authors = [...article.matchAll(/<Author\b[\s\S]*?<LastName>([\s\S]*?)<\/LastName>[\s\S]*?<Initials>([\s\S]*?)<\/Initials>[\s\S]*?<\/Author>/gi)]
      .slice(0, 5).map(author => decodeXml(author[2]) + " " + decodeXml(author[1])).join(", ");
    return {
      type: "PubMed indeksli biyomedikal yayın kaydı (hakemlilik ayrıca doğrulanmadı)",
      sourceType: "biomedical_index",
      isAcademic: true,
      peerReviewVerified: false,
      verification: "PubMed bibliyografik kayıt ve PMID bulundu; bu kayıt tek başına hakemlilik veya içerik doğruluğu kanıtı değildir.",
      title: title || "Başlıksız PubMed kaydı",
      url: pmid ? "https://pubmed.ncbi.nlm.nih.gov/" + encodeURIComponent(pmid) + "/" : "",
      date: [year, month, day].filter(Boolean).join("-") || "Belirtilmemiş",
      doi,
      pmid,
      content: [
        abstractParts.length ? "Özet: " + abstractParts.join(" ") : "Özet bulunamadı.",
        authors ? "Yazarlar: " + authors : ""
      ].filter(Boolean).join(". ").slice(0, 2600)
    };
  }).filter(item => item.url && item.title);
}

const atomTag = (xml, tag) => {
  const match = String(xml || "").match(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)</" + tag + ">", "i"));
  return match ? decodeXml(match[1]) : "";
};

export async function searchArxiv({ query, fetchText }) {
  if (typeof fetchText !== "function") throw new TypeError("fetchText gereklidir.");
  const url = new URL("https://export.arxiv.org/api/query");
  url.search = new URLSearchParams({
    search_query: "all:" + String(query || "").slice(0, 250),
    start: "0", max_results: "6", sortBy: "relevance", sortOrder: "descending"
  }).toString();
  const xml = await fetchText(url.toString(), {}, 15000);
  const entries = [...String(xml || "").matchAll(/<entry\b[\s\S]*?<\/entry>/gi)];
  return entries.slice(0, 6).map(match => {
    const entry = match[0];
    const id = atomTag(entry, "id");
    const title = atomTag(entry, "title");
    const summary = atomTag(entry, "summary");
    const published = atomTag(entry, "published");
    const authors = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>\s*<\/author>/gi)]
      .slice(0, 5).map(author => decodeXml(author[1])).join(", ");
    const arxivId = id.match(/\/abs\/([^?#]+)/i)?.[1] || "";
    return {
      type: "arXiv ön baskı (hakemli yayın olduğu varsayılmaz)",
      sourceType: "preprint",
      isAcademic: true,
      peerReviewVerified: false,
      verification: "arXiv kayıt kimliği ve metadata bulundu; ön baskı olarak sınıflandırıldı, hakemlilik doğrulanmadı.",
      title,
      url: id,
      date: published ? published.slice(0, 10) : "Belirtilmemiş",
      arxivId,
      content: [
        summary ? "Özet: " + summary : "Özet bulunamadı.",
        authors ? "Yazarlar: " + authors : ""
      ].filter(Boolean).join(". ").slice(0, 2600)
    };
  }).filter(item => item.url && item.title);
}
