// Deterministic answers for explicitly requested family-name facts.
// Stored values are treated as untrusted data: placeholders and extraction artifacts
// must never be presented as a person's name.
const normalize = value => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\\u0300-\\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g")
  .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
  .replace(/[^a-z0-9]+/g, " ").trim();

const SON_NAME_KEYS = new Set([
  "son name", "son full name", "son fullname",
  "child name", "child full name",
  "oglumun adi", "oglumun ismi",
  "family son name", "family son full name"
]);

const INVALID_NAME_VALUES = new Set([
  "nr", "n r", "na", "n a", "n a name", "n a",
  "unknown", "unknown name", "not known", "not available",
  "not provided", "none", "null", "undefined", "empty",
  "test", "name", "full name", "child name", "son name",
  "bilinmiyor", "belirsiz", "yok", "kayit yok", "isim yok",
  "ad yok", "ogul", "cocuk"
]);

function getUsableName(value) {
  if (typeof value !== "string") return "";
  const candidate = value.trim().replace(/\\s+/g, " ");
  if (!candidate || candidate.length > 120) return "";
  const normalized = normalize(candidate);
  if (!normalized || INVALID_NAME_VALUES.has(normalized)) return "";
  if (!/[a-z]/i.test(candidate)) return "";
  // Extraction artifacts and one-character fragments are not acceptable names.
  if (candidate.length < 2 || /^[^\\p{L}]+$/u.test(candidate)) return "";
  return candidate;
}

export function isSonNameQuestion(message) {
  const q = normalize(message);
  return [
    "oglumun adi", "oglumun ismi", "oglum kim",
    "erkek cocugumun adi", "erkek cocugumun ismi",
    "cocugumun adi", "cocugumun ismi", "cocugum kim",
    "evladimin adi", "evladimin ismi"
  ].some(phrase => q === phrase || q.startsWith(phrase + " ") || q.includes(phrase + " ne"));
}

export function resolveSonNameAnswer(message, memories, enabled = true) {
  if (!isSonNameQuestion(message)) return null;
  if (!enabled) {
    return "Bu bilgiyi şu anda kayıtlı hafızadan kontrol edemiyorum. Yanlış bir isim vermemek için tahminde bulunmayacağım.";
  }

  const rows = Array.isArray(memories) ? memories : [];
  const matches = rows
    .map(row => ({
      key: normalize(row?.memory_key),
      name: getUsableName(row?.memory_value)
    }))
    .filter(row => SON_NAME_KEYS.has(row.key) && row.name)
    .sort((a, b) => {
      const rank = key => key === "son full name" || key === "child full name" ? 0 : 1;
      return rank(a.key) - rank(b.key);
    });

  if (matches.length) {
    return "Oğlunuzun adı " + matches[0].name + ".";
  }

  return "Oğlunuzun adını kayıtlı hafızamda güvenilir biçimde doğrulayamadım. Yanlış bilgi vermemek için isim uydurmayacağım.";
}
