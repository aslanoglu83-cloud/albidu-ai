const MAX_HTML_BYTES = 300_000;
const MAX_REDIRECTS = 3;
const MAX_ARTICLE_CHARS = 9000;

export function normalizeIstanbulDateKey(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[Tt ]\d{2}:\d{2})/);
  if (!iso) return "";
  const year = Number(iso[1]);
  const month = Number(iso[2]);
  const day = Number(iso[3]);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(timestamp));
  return [
    parts.find(x => x.type === "year")?.value,
    parts.find(x => x.type === "month")?.value,
    parts.find(x => x.type === "day")?.value
  ].join("-");
}

export function getSafeNewsUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const blockedSuffixes = [
    ".localhost", ".local", ".internal", ".test", ".example", ".invalid", ".onion"
  ];
  const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
  const isIpv6 = host.includes(":");
  if (
    url.protocol !== "https:" ||
    url.username || url.password ||
    (url.port && url.port !== "443") ||
    !host.includes(".") ||
    isIpv4 || isIpv6 ||
    host === "localhost" ||
    blockedSuffixes.some(suffix => host.endsWith(suffix))
  ) return null;
  return url;
}

export function getPublisherDomain(value) {
  const url = getSafeNewsUrl(value);
  if (!url) return "";
  const labels = url.hostname.toLowerCase().split(".");
  const multiLabelSuffixes = new Set([
    "co.uk", "org.uk", "ac.uk", "gov.uk",
    "com.tr", "org.tr", "net.tr", "gov.tr", "edu.tr",
    "com.au", "net.au", "org.au", "co.nz",
    "co.jp", "co.kr", "com.br", "com.mx", "co.in"
  ]);
  const suffix2 = labels.slice(-2).join(".");
  return labels.length >= 3 && multiLabelSuffixes.has(suffix2)
    ? labels.slice(-3).join(".")
    : labels.slice(-2).join(".");
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))));
}

function htmlToText(value) {
  return decodeHtml(String(value || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|header|aside|form|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?\s*>|<\/(p|div|li|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export function extractArticleText(html) {
  const source = String(html || "");
  const title = decodeHtml(
    source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
    source.match(/<meta\b[^>]*(?:property|name)=["']og:title["'][^>]*content=["']([^"']+)/i)?.[1] ||
    ""
  ).replace(/<[^>]+>/g, " ").trim().slice(0, 300);

  const metaTags = source.match(/<meta\b[^>]*>/gi) || [];
  const readAttributes = tag => {
    const attrs = {};
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
    return attrs;
  };
  const metaContent = name => {
    for (const tag of metaTags) {
      const attrs = readAttributes(tag);
      if ([attrs.property, attrs.name, attrs.itemprop].some(value => String(value || "").toLowerCase() === name.toLowerCase()) && attrs.content) return attrs.content;
    }
    return "";
  };
  const dateCandidates = [
    metaContent("article:published_time"),
    metaContent("og:published_time"),
    metaContent("datePublished"),
    metaContent("parsely-pub-date"),
    metaContent("sailthru.date"),
    metaContent("pubdate"),
    metaContent("publish-date"),
    metaContent("publishdate"),
    metaContent("DC.date.issued"),
    metaContent("dcterms.issued"),
    ...[...source.matchAll(/["']datePublished["']\s*:\s*["']([^"']+)["']/gi)].map(match => match[1]),
    ...[...source.matchAll(/<time\b[^>]*datetime=["']([^"']+)["'][^>]*>/gi)].map(match => match[1])
  ].filter(Boolean);
  const publishedDate = dateCandidates.map(normalizeIstanbulDateKey).find(Boolean) || "";

  const articleHtml =
    source.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ||
    source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ||
    source;
  const paragraphs = [...articleHtml.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => htmlToText(match[1]))
    .filter(text => text.length >= 35);
  const paragraphText = paragraphs.join("\n");
  const text = (paragraphText.length >= 300 ? paragraphText : htmlToText(articleHtml))
    .slice(0, MAX_ARTICLE_CHARS);
  return { title, text, publishedDate, paragraphCount: paragraphs.length };
}

async function readBoundedBody(response, maxBytes) {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error("article_too_large");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("article_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function fetchNewsArticle(value, fetchImpl = fetch) {
  let url = getSafeNewsUrl(value);
  if (!url) return { ok: false, reason: "unsafe_or_unsupported_url" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    let response;
    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
      response = await fetchImpl(url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "AlBiDuAI-NewsVerifier/1.0"
        }
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location || redirect === MAX_REDIRECTS) {
        return { ok: false, reason: "redirect_limit_or_missing_location" };
      }
      url = getSafeNewsUrl(new URL(location, url).toString());
      if (!url) return { ok: false, reason: "unsafe_redirect" };
    }
    if (!response?.ok) return { ok: false, reason: `http_${response.status}` };
    const contentType = response.headers.get("content-type") || "";
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      return { ok: false, reason: "non_html_content" };
    }
    const html = await readBoundedBody(response, MAX_HTML_BYTES);
    const extracted = extractArticleText(html);
    if (extracted.text.length < 350 || (extracted.paragraphCount < 2 && extracted.text.length < 900)) return { ok: false, reason: "insufficient_article_text" };
    const searchUrlHost = getPublisherDomain(value);
    const finalUrlHost = getPublisherDomain(url.toString());
    return {
      ok: true,
      finalUrl: url.toString(),
      publisherDomain: finalUrlHost || searchUrlHost,
      title: extracted.title,
      text: extracted.text,
      publishedDate: extracted.publishedDate,
      paragraphCount: extracted.paragraphCount,
      contentLength: extracted.text.length
    };
  } catch (error) {
    return {
      ok: false,
      reason: error?.name === "AbortError" ? "timeout" : safeFailureReason(error)
    };
  } finally {
    clearTimeout(timer);
  }
}

function safeFailureReason(error) {
  const message = String(error?.message || "");
  return ["article_too_large"].includes(message) ? message : "fetch_or_parse_error";
}

function articleTokenSet(value) {
  return new Set(String(value || "")
    .toLocaleLowerCase("en-US")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(/\s+/)
    .filter(token => token.length > 2));
}

function isNearDuplicateArticle(left, right) {
  const a = articleTokenSet(left);
  const b = articleTokenSet(right);
  if (a.size < 45 || b.size < 45) return false;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection++;
  const union = a.size + b.size - intersection;
  return union > 0 && intersection / union >= 0.88;
}

const TURKISH_MONTHS = { ocak:1, şubat:2, subat:2, mart:3, nisan:4, mayıs:5, mayis:5, haziran:6, temmuz:7, ağustos:8, agustos:8, eylül:9, eylul:9, ekim:10, kasım:11, kasim:11, aralık:12, aralik:12 };
const ENGLISH_MONTHS = { january:1, jan:1, february:2, feb:2, march:3, mar:3, april:4, apr:4, may:5, june:6, jun:6, july:7, jul:7, august:8, aug:8, september:9, sep:9, sept:9, october:10, oct:10, november:11, nov:11, december:12, dec:12 };

function normalizeExplicitHumanDate(value) {
  const raw = String(value || "").trim().replace(/[.,;]+$/, "");
  const iso = raw.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (iso) return normalizeIstanbulDateKey(iso[0]);
  let match = raw.match(/\b(\d{1,2})\s+([\p{L}]+)\s+(\d{4})\b/u);
  if (match) {
    const month = TURKISH_MONTHS[match[2].toLocaleLowerCase("tr-TR")] || ENGLISH_MONTHS[match[2].toLowerCase()];
    if (month) return normalizeIstanbulDateKey(match[3] + "-" + String(month).padStart(2,"0") + "-" + match[1].padStart(2,"0"));
  }
  match = raw.match(/\b([\p{L}]+)\s+(\d{1,2}),?\s+(\d{4})\b/u);
  if (match) {
    const month = ENGLISH_MONTHS[match[1].toLowerCase()];
    if (month) return normalizeIstanbulDateKey(match[3] + "-" + String(month).padStart(2,"0") + "-" + match[2].padStart(2,"0"));
  }
  return "";
}

/**
 * Accept only Tavily's cleaned publisher-page raw content, with substantial
 * text and an explicit publication-date label matching the requested day.
 * Search snippets, updated dates, and undated extracts never qualify.
 */
export function getNewsFallbackRejectionReason(source, expectedDate) {
  const text = String(source?.rawContent || "").trim();
  if (!getSafeNewsUrl(source?.url)) return "unsafe_url";
  if (text.length < 600) return "insufficient_raw_content";
  const dateLabel = /(?:^|[\n|•])\s*(?:[-*]\s*)?(?:\*{0,2})?(?:published(?:\s+on|\s+date)?|publication\s+date|date\s+published|yayın\s+tarihi|yayımlanma\s+tarihi|yayinlanma\s+tarihi)(?:\*{0,2})\s*(?:[:：\-–]\s*|\s+)([^\n|]{4,60})/im;
  const match = text.match(dateLabel);
  if (!match) return "publication_date_label_missing";
  const publishedDate = normalizeExplicitHumanDate(match[1]);
  if (!publishedDate) return "publication_date_unparseable";
  if (publishedDate !== expectedDate) return "publication_date_mismatch";
  return "";
}

export function buildNewsFallbackEvidence(source, expectedDate) {
  if (getNewsFallbackRejectionReason(source, expectedDate)) return null;
  const text = String(source?.rawContent || "").trim();
  const dateLabel = /(?:^|[\n|•])\s*(?:[-*]\s*)?(?:\*{0,2})?(?:published(?:\s+on|\s+date)?|publication\s+date|date\s+published|yayın\s+tarihi|yayımlanma\s+tarihi|yayinlanma\s+tarihi)(?:\*{0,2})\s*(?:[:：\-–]\s*|\s+)([^\n|]{4,60})/im;
  const match = text.match(dateLabel);
  const publishedDate = normalizeExplicitHumanDate(match[1]);
  return { text: text.slice(0, MAX_ARTICLE_CHARS), publishedDate, dateEvidence: "Tavily'nin yayıncı URL'sinden çıkardığı içerikte açık yayın tarihi ibaresi" };
}

export function validateNewsAnswer(answer, sources) {
  const lines = String(answer || "").split(/\r?\n/);
  const starts = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(?:[-*•]|\d+[.)])\s+/.test(lines[i])) starts.push(i);
  }
  if (!starts.length) return {
    ok: false, reason: "numbered_or_bulleted_items_missing", checkedItems: 0, failures: [], items: []
  };
  const failures = [];
  const items = [];
  for (let index = 0; index < starts.length; index++) {
    const start = starts[index];
    const end = starts[index + 1] ?? lines.length;
    const block = lines.slice(start, end).join("\n");
    const citationIds = [...new Set([...block.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1])))];
    const citedSources = citationIds.map(id => ({ id, source: sources[id - 1] }))
      .filter(entry => entry.source?.contentVerified === true && entry.source?.publisherDomain);
    const independentSources = [];
    for (const entry of citedSources) {
      const duplicateDomain = independentSources.some(existing => existing.source.publisherDomain === entry.source.publisherDomain);
      const syndicatedCopy = independentSources.some(existing => isNearDuplicateArticle(existing.source.content, entry.source.content));
      if (!duplicateDomain && !syndicatedCopy) independentSources.push(entry);
    }
    const domains = [...new Set(independentSources.map(entry => entry.source.publisherDomain))];
    const item = {
      id: index + 1,
      text: block.slice(0, 1200),
      citationIds,
      publishers: domains,
      evidence: independentSources.map(entry => ({
        id: entry.id,
        publisherDomain: entry.source.publisherDomain,
        title: String(entry.source.title || "").slice(0, 250),
        content: String(entry.source.content || "").slice(0, 3200)
      }))
    };
    items.push(item);
    if (domains.length < 2) failures.push({
      item: index + 1,
      independentPublishers: domains.length
    });
  }
  return {
    ok: failures.length === 0,
    reason: failures.length ? "insufficient_independent_publishers_per_item" : "",
    checkedItems: starts.length,
    failures,
    items
  };
}


export function buildNewsSearchQueries(baseQuery, dateKey) {
  const base = String(baseQuery || "").replace(/\s+/g, " ").trim();
  const date = String(dateKey || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const candidates = [
    base ? `${base} ${date} latest news` : `${date} latest news`,
    `${date} Türkiye gündem son dakika haberleri`,
    `${date} world international news headlines`
  ];
  const seen = new Set();
  return candidates.filter(query => {
    const key = query.toLocaleLowerCase("en-US");
    if (!query || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}



export function buildNewsFollowupQueries(sources, dateKey, limit = 4) {
  const date = String(dateKey || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(sources)) return [];
  const seen = new Set();
  const queries = [];
  for (const source of sources) {
    const title = String(source?.title || "")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/[\[\]{}<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 150);
    if (title.length < 18) continue;
    const key = title.toLocaleLowerCase("en-US");
    if (seen.has(key)) continue;
    seen.add(key);
    queries.push("\"" + title + "\" " + date + " independent coverage");
    if (queries.length >= Math.max(1, Math.min(6, Number(limit) || 4))) break;
  }
  return queries;
}
