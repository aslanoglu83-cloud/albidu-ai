import assert from "node:assert/strict";
import { validateSemanticEvidence } from "../worker/src/semantic-evidence.mjs";

const normalize = value => String(value || "")
  .toLocaleLowerCase("tr-TR")
  .normalize("NFD")
  .replace(/[\\u0300-\\u036f]/g, "")
  .replace(/[ıİ]/g, "i")
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o")
  .replace(/ş/g, "s").replace(/ü/g, "u")
  .replace(/[^a-z0-9]+/g, " ").trim();

const cases = [
  ["Doğrudan ilgili kaynakta gerçek kanıt korunur", {category:"direct",evidence:"iklim değişikliği sıcaklık artışına neden olur",sourceText:"Bu çalışma iklim değişikliği sıcaklık artışına neden olur bulgusunu inceler.",reason:"Doğrudan"}, {category:"direct",evidence:"iklim değişikliği sıcaklık artışına neden olur",evidenceInvalid:false}],
  ["Dolaylı ilgili kaynakta gerçek kanıt korunur", {category:"indirect",evidence:"uzun dönemli sıcaklık eğilimleri",sourceText:"Uzun dönemli sıcaklık eğilimleri bölgesel etkileri göstermektedir.",reason:"Dolaylı"}, {category:"indirect",evidence:"uzun dönemli sıcaklık eğilimleri",evidenceInvalid:false}],
  ["Kanıtsız olumlu sınıflandırma belirsize düşürülür", {category:"direct",evidence:"",sourceText:"Kaynak yalnızca deniz taşımacılığını inceler.",reason:"İddia"}, {category:"uncertain",evidence:"",evidenceMissing:true,evidenceInvalid:true}],
  ["Kaynakta bulunmayan alıntı belirsize düşürülür", {category:"direct",evidence:"kuantum bilgisayarlar her hastalığı iyileştirir",sourceText:"Kaynak deniz seviyesindeki değişimleri inceler.",reason:"Model"}, {category:"uncertain",evidence:"",evidenceInvalid:true}],
  ["İlgisiz sınıflandırma kanıt olmadan korunur", {category:"irrelevant",evidence:"",sourceText:"Kaynak yalnızca deniz taşımacılığını inceler.",reason:"Konu dışı"}, {category:"irrelevant",evidence:"",evidenceInvalid:false}],
  ["Türkçe karakter normalizasyonu ile kanıt eşleşir", {category:"direct",evidence:"çalışmanın sonuçları",sourceText:"Çalışmanın sonuçları açıkça raporlanmıştır.",reason:"Bulgu"}, {category:"direct",evidence:"çalışmanın sonuçları",evidenceInvalid:false}]
];

for (const [name,input,expected] of cases) {
  const actual = validateSemanticEvidence(input, normalize);
  for (const [key,value] of Object.entries(expected)) assert.equal(actual[key],value,name+" — "+key);
  console.log("PASS "+name);
}
assert.throws(() => validateSemanticEvidence({category:"direct"}, null), /normalize fonksiyonu gereklidir/);
console.log("PASS normalize bağımlılığı zorunlu");
console.log("AlBiDu semantic evidence behavioral tests: 7 passed.");
