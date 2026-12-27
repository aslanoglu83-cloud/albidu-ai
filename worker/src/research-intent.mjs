const EXPLICIT_RESEARCH = /\b(internet|web'de|webde|araştır|araştırma|kaynakça|kaynakları|kaynaklarla|kaynak göster|akademik|bilimsel|literatür|literatur|tarihsel|güncel|son dakika|haberleri araştır|web search|research|sources|citations|academic|scientific|latest|current news)\b/i;
const FRESH_OR_HIGH_IMPACT = /\b(bugün|dün|yarın|şu an|şimdi|güncel|son dakika|son\s+\d+\s+gün|son\s+\d+\s+hafta|son\s+\d+\s+ay|fiyat|ücret|maaş|kur|döviz|borsa|hisse|faiz|enflasyon|seçim|mevzuat|kanun|yasa|yönetmelik|mahkeme|karar|ilaç|tedavi|hastalık|salgın|istatistik|veri seti|pazar payı|şirket|CEO|başkan|bakan|seçim|hava durumu|deprem|maç|puan durumu|who|latest|today|yesterday|tomorrow|current|price|exchange rate|stock|interest rate|inflation|election|law|regulation|court|medicine|treatment|disease|outbreak|statistics|dataset|market share|company|CEO|president|minister|weather|earthquake|match|standings)\b/i;
const INTERROGATIVE = /\b(nedir|ne demek|kimdir|kim|ne zaman|nerede|hangi|kaç|nasıl|neden|niçin|ne kadar|hangisi|what|who|when|where|which|how|why|how much|how many|qué|quién|cuando|cuándo|dónde|cuál|cómo|por qué|cuánto|qui|quoi|quand|où|quel|quelle|comment|pourquoi|wer|was|wann|wo|welche|wie|warum|wer|was|wann|wo|wie|warum)\b|[؟?？]/i;
const CONVERSATIONAL = /^(nasılsın|nasilsin|merhaba|selam|günaydın|iyi akşamlar|iyi geceler|sen kimsin|adın ne|adinin ne|bana nasıl yardımcı olabilirsin|nasıl yardımcı olabilirsin|what can you do|who are you|how are you|hello|hi|hey|bonjour|hola|hallo)\b/i;
const PERSONAL_MEMORY = /\b(oglumun adi|oglumun ismi|cocugumun adi|cocugumun ismi|evladimin adi|esimin adi|karimin adi|kocamin adi|benim adim|beni hatirliyor musun|what is my son's name|what is my child's name|what is my wife's name|what is my name)\b/i;
const CREATIVE = /\b(çevir|cevir|translate|rewrite|yeniden yaz|kod yaz|kaynak kodu|kod oluştur|kod olustur|program yaz|uygulama geliştir|uygulama gelistir|düzelt|duzelt|özetle|ozetle|summarize|e.?posta yaz|email yaz|mesaj yaz|şiir yaz|siir yaz|hikaye yaz|story write|write an email|write a message|write a poem|generate code|kod yaz)\b/i;

export function classifyResearchIntent(message) {
  const text = String(message ?? "").replace(/\s+/g, " ").trim();
  if (!text) return { shouldResearch: false, reason: "empty" };
  if (CONVERSATIONAL.test(text)) return { shouldResearch: false, reason: "conversation" };
  if (PERSONAL_MEMORY.test(text)) return { shouldResearch: false, reason: "personal_memory" };
  if (EXPLICIT_RESEARCH.test(text)) return { shouldResearch: true, reason: "explicit_research" };
  if (FRESH_OR_HIGH_IMPACT.test(text)) return { shouldResearch: true, reason: "fresh_or_high_impact" };
  if (CREATIVE.test(text)) return { shouldResearch: false, reason: "creative_transformation" };
  if (INTERROGATIVE.test(text)) return { shouldResearch: true, reason: "factual_question" };
  return { shouldResearch: false, reason: "no_research_signal" };
}

export function buildResearchSearchQuery(message, maxLength = 300) {
  const cleaned = String(message ?? "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(hiçbir rakamı|kaynakların bağlantılarını|profesyonel.*rapor|uydurma)\b.*$/i, " ")
    .replace(/[\r\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, Math.max(80, Math.min(600, Number(maxLength) || 300)));
}
