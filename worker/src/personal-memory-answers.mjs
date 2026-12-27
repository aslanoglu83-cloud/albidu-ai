// Deterministic answers for explicitly requested family-name facts.
// This module never invents a value: it returns a stored value or a safe abstention.
const normalize = value => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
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
    .filter(row => SON_NAME_KEYS.has(normalize(row?.memory_key)))
    .filter(row => typeof row?.memory_value === "string" && row.memory_value.trim())
    .sort((a, b) => {
      const rank = key => key === "son full name" || key === "child full name" ? 0 : 1;
      return rank(normalize(a.memory_key)) - rank(normalize(b.memory_key));
    });

  if (matches.length) {
    return "Oğlunuzun adı " + matches[0].memory_value.trim() + ".";
  }

  return "Oğlunuzun adını kayıtlı hafızamda doğrulayamadım. Yanlış bilgi vermemek için isim uydurmayacağım.";
}
