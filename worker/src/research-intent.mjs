const normalizeIntentText = value => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o")
  .replace(/ş/g, "s").replace(/ü/g, "u");

const EXPLICIT_RESEARCH = /\b(internet|web'de|webde|arastir|arastirma|kaynakca|kaynaklari|kaynaklarla|kaynak goster|akademik|bilimsel|literatur|tarihsel|guncel|son dakika|haberleri arastir|web search|research|sources|citations|academic|scientific|latest|current news)\b/i;
const FRESH_OR_HIGH_IMPACT = /\b(bugun|dun|yarin|su an|simdi|guncel|son dakika|son\s+(duyuru\w*|haber\w*|gelisme\w*|surum\w*|guncelleme\w*|rapor\w*|veri\w*)|son\s+\d+\s+gun|son\s+\d+\s+hafta|son\s+\d+\s+ay|fiyat|ucret|maas|kur|doviz|borsa|hisse|faiz|enflasyon|secim|mevzuat|kanun|yasa|yonetmelik|mahkeme|karar|ilac|tedavi|hastalik|salgin|istatistik|veri seti|pazar payi|sirket|CEO|baskan|bakan|hava durumu|deprem|mac|puan durumu|who|latest|today|yesterday|tomorrow|current|price|exchange rate|stock|interest rate|inflation|election|law|regulation|court|medicine|treatment|disease|outbreak|statistics|dataset|market share|company|president|minister|weather|earthquake|match|standings)\b/i;
const INTERROGATIVE = /\b(nedir|ne demek|kimdir|kim|ne zaman|nerede|hangi|kac|nasil|neden|nicin|ne kadar|hangisi|what|who|when|where|which|how|why|how much|how many|que|quien|cuando|donde|cual|como|por que|cuanto|qui|quoi|quand|ou|quel|quelle|comment|pourquoi|wer|was|wann|wo|welche|wie|warum|o que|quem|quando|onde|qual|quanto|chi|che cosa|che cos|dove|quale|perche)\b|[؟?？]/i;
const MULTISCRIPT_INTERROGATIVE = /(что|кто|когда|где|как|почему|什么|谁|何时|哪里|如何|为什么|多少|ما هو|ما هي|من هو|متى|أين|كيف|لماذا|كم|何|誰|いつ|どこ|どう|なぜ|무엇|누구|언제|어디|어떻게|왜)/iu;
const CONVERSATIONAL = /^(nasilsin|merhaba|selam|gunaydin|iyi aksamlar|iyi geceler|sen kimsin|senin adin ne|adin ne|bana nasil yardimci olabilirsin|nasil yardimci olabilirsin|yardimci olabilir misin|bana yardim eder misin|sana bir sey sorabilir miyim|biraz sohbet edelim mi|biraz sohbet edelim|sohbet edelim mi|muhabbet edelim|ne haber|ne yapiyorsun|what can you do|who are you|what is your name|how are you|what's up|how's it going|can you help me|can i ask you something|hello|hi|hey|bonjour|hola|hallo)[?!. ]*$/i;
const PERSONAL_MEMORY = /\b(oglumun adi|oglumun ismi|cocugumun adi|cocugumun ismi|evladimin adi|esimin adi|karimin adi|kocamin adi|benim adim|beni hatirliyor musun|what is my son's name|what is my child's name|what is my wife's name|what is my name)\b/i;
const CREATIVE = /\b(cevir|translate|rewrite|yeniden yaz|kod yaz|kaynak kodu|kod olustur|program yaz|uygulama gelistir|duzelt|ozetle|summarize|e.?posta yaz|email yaz|mesaj yaz|siir yaz|hikaye yaz|story write|write an email|write a message|write a poem|generate code|resim olustur|gorsel olustur|logo tasarla|tasarim yap|video olustur|excel olustur|pdf olustur|tablo olustur|create an image|generate an image|create a video|generate a video|make a logo|create a spreadsheet|make a table)\w*\b/i;

export function classifyResearchIntent(message) {
  const text = String(message ?? "").replace(/\s+/g, " ").trim();
  if (!text) return { shouldResearch: false, reason: "empty" };
  const normalized = normalizeIntentText(text);
  if (CONVERSATIONAL.test(normalized)) return { shouldResearch: false, reason: "conversation" };
  if (PERSONAL_MEMORY.test(normalized)) return { shouldResearch: false, reason: "personal_memory" };
  if (EXPLICIT_RESEARCH.test(normalized)) return { shouldResearch: true, reason: "explicit_research" };
  if (FRESH_OR_HIGH_IMPACT.test(normalized)) return { shouldResearch: true, reason: "fresh_or_high_impact" };
  if (CREATIVE.test(normalized)) return { shouldResearch: false, reason: "creative_transformation" };
  if (INTERROGATIVE.test(normalized) || MULTISCRIPT_INTERROGATIVE.test(text)) return { shouldResearch: true, reason: "factual_question" };
  return { shouldResearch: false, reason: "no_research_signal" };
}

export function buildResearchSearchQuery(message, maxLength = 300) {
  const cleaned = String(message ?? "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(hicbir rakami|kaynaklarin baglantilarini|profesyonel.*rapor|uydurma)\b.*$/i, " ")
    .replace(/[\r\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, Math.max(80, Math.min(600, Number(maxLength) || 300)));
}
