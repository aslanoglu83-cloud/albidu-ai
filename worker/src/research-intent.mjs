/**
 * Detect explicit information-retrieval intent without treating incidental
 * date words, greetings, or questions about the assistant as web research.
 */
export function isResearchRequest(value) {
  const text = String(value || "").toLocaleLowerCase("tr-TR")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return false;

  const explicitResearch =
    /\b(?:araştır|araştırma\s+yap|internette\s+ara|internet(?:te)?\s+araştır|web(?:'de|de)\s+ara|web(?:'de|de)\s+araştır|kaynak(?:ları|larla|ça)?\s+(?:bul|göster|listele|ver)|akademik\s+(?:kaynak|literatür)\s+(?:bul|tara)|literatür\s+taraması\s+yap|karşılaştır|kıyasla|haberleri\s+getir|son\s+gelişmeleri\s+(?:bul|araştır)|fiyatlarını\s+(?:bul|karşılaştır|araştır))\b/i;
  if (explicitResearch.test(text)) return true;

  const timeCue =
    /(?:\bbugün\b|bugünkü(?=\s|$|[,.!?])|\bgüncel\b|\bson\s+dakika\b|\bşu\s+an\b|\bşimdiki\b|\b202[6-9]\b|\b203\d\b)/i.test(text);
  const currentTopic =
    /\b(?:haber(?:ler|leri)?|gündem|gelişme(?:ler)?|fiyat(?:lar[ıi])?|kur(?:lar[ıi])?|döviz|borsa|hisse|altın|faiz|enflasyon|ekonomi|seçim|maç|karşılaşma|sonuç(?:lar[ıi])?|hava\s+durumu|mevzuat|yasa|iş\s+ilanı|uçuş|etkinlik|takvim)\b/i.test(text);
  return timeCue && currentTopic;
}

/**
 * Preserve the complete research question. The former first-sentence split
 * turned multi-sentence requests into noise such as the greeting "Merhaba".
 */
export function buildResearchSearchQuery(value) {
  return String(value || "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^(?:(?:merhaba|selam|iyi\s+günler|iyi\s+akşamlar|günaydın)[,!\.\s]+)+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}
