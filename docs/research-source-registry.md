# AlBiDu AI — Güvenilir Araştırma Kaynakları Kataloğu

## Amaç

AlBiDu AI, internetin tamamını kopyalamaya çalışmaz. Sorunun alanına göre yetkili API'lerden ve açık veri kataloglarından sorgu yapar; izin verilen metadata ve içerikleri indeksler; her iddiayı kaynağına bağlar. Kaynak kaydı bulunması, o kaynaktaki her iddianın doğru olduğunu tek başına kanıtlamaz.

## İlk dalga: ücretsiz / açık erişimli kaynaklar

| Alan | Kaynak | Erişim / kullanım | Önemli sınır |
|---|---|---|---|
| Akademik yayın metadata'sı | Crossref | Works API; DOI, başlık, yazar, yayıncı ve tarih metadata'sı | DOI eşleşmesi hakemlik veya bilimsel kalite kanıtı değildir. |
| Akademik yayın grafiği | OpenAlex | REST API; temel sorgu ücretsiz, ücretsiz API anahtarı daha yüksek günlük kota sağlar | Metadata grafiğidir; tam metin deposu değildir. Veri lisansı ve API hizmet şartları ayrı değerlendirilir. |
| Biyomedikal literatür | Europe PMC | Açık REST API; makale metadata'sı ve mevcutsa özet | Tıbbi tavsiye yerine geçmez; çalışma türü ve kanıt seviyesi ayrıştırılır. |
| Biyomedikal literatür | NCBI PubMed / E-utilities | Entrez arama ve kayıt alma API'leri | NCBI kullanım kuralları, hız sınırları ve atıf koşulları uygulanır. |
| Ön baskılar | arXiv | Atom tabanlı arama API'si | Ön baskı, hakemli yayın olarak etiketlenmez. Sürüm numarası korunur. |
| Küresel kalkınma istatistikleri | World Bank Indicators API | Ücretsiz API; JSON/XML | Gösterge tanımı, ülke, birim ve referans yılı cevapla birlikte gösterilir. |
| Avrupa istatistikleri | Eurostat API | Ücretsiz REST / SDMX / JSON-stat | Veri seti kodu, boyutlar, güncelleme ve revizyon durumu saklanır. |
| Uzay ve bilim | NASA veri servisleri | Açık API ve veri katalogları; bazı servislerde ücretsiz anahtar | API bazında kota ve güncellik kontrol edilir; kullanımdan kalkmış eski endpoint'ler kullanılmaz. |
| Jeoloji ve yer bilimleri | USGS | Deprem, su, harita ve ScienceBase API'leri | Ölçüm zamanı, konum, ölçü birimi ve veri seti belirtilir. |
| Hava ve iklim | NOAA / NCEI / National Weather Service | Açık veri servisleri; bazı uçlarda ücretsiz token gerekir | Gözlem ile tahmin ayrılır; zaman damgası ve istasyon bilgisi korunur. |
| Genel ansiklopedik bağlam | Wikipedia / Wikidata | API ve yapılandırılmış bilgi sorguları | Tek başına yüksek riskli iddiaları doğrulamak için kullanılmaz. |

## Sonraki kaynak grupları

- Hukuk: Türkiye Resmî Gazete, Mevzuat Bilgi Sistemi, EUR-Lex ve ilgili ülkenin resmî mevzuat portalları.
- Sağlık: WHO, Sağlık Bakanlığı, NCBI, Europe PMC ve ulusal halk sağlığı kurumları.
- Tarih ve kültür: UNESCO, Europeana, Library of Congress, ulusal arşivler ve kütüphaneler.
- Ekonomi: IMF, OECD, World Bank, Eurostat ve ulusal istatistik kurumları.
- Coğrafya ve çevre: USGS, NOAA, Copernicus ve ulusal jeoloji/meteoroloji kurumları.
- Güncel olaylar: arama sağlayıcısı keşif için kullanılabilir; nihai atıf mümkün olduğunda haberin orijinal yayıncısına yapılır.

Her yeni kaynak eklenmeden önce resmi API dokümanı, erişim şartı, lisans, ticari kullanım izni, kota, güncelleme sıklığı ve veri saklama hakkı incelenir. Ücretli hizmet veya ön ödeme gerektiren kaynaklar, AlBiDu abonelik geliri oluşmadan etkinleştirilmez.

## Kaynak güveni ve cevap politikası

Kaynak güvenilirliği yalnızca alan adına göre belirlenmez. Her sonuç için aşağıdaki alanlar saklanır:

- `provider`, `source_id`, `canonical_url`, `retrieved_at`
- `published_at`, `updated_at`, `language`, `jurisdiction`
- `source_type`: primary, official, peer_reviewed, preprint, reference, news, dataset
- `license`, `access_terms`, `content_scope`
- `doi`, `pmid`, `arxiv_id`, `dataset_id` gibi kalıcı tanımlayıcılar
- `claim_support`, `contradictions`, `verification_status`

### Kanıt kuralları

1. Hukuk, sağlık, finans ve güvenlik gibi yüksek etkili alanlarda mümkün olduğunda birincil/resmî kaynak önceliklidir.
2. Akademik kaynaklarda yayın türü, hakemlik durumu, DOI/PMID ve yayın tarihi ayrı alanlardır. Ön baskı hakemli makale gibi sunulmaz.
3. Bir iddia için bağımsız kaynaklar aranır. Aynı basın bültenini kopyalayan siteler bağımsız doğrulama sayılmaz.
4. Kaynaklar çelişirse her iki görüş, tarih ve metodolojik fark gösterilir; model kendi başına hakemlik yapıp çelişkiyi gizlemez.
5. Tarihsel bilgi, güncel bilgi ve gelecek senaryoları ayrılır. Gelecek olaylar kesin bilgi olarak sunulmaz.
6. Kaynak yetersizse sistem kesin yanıt üretmek yerine kanıtın yetersiz olduğunu söyler.
7. Alıntı ve tam metin kullanımı kaynak lisansına ve telif koşullarına uyar. İndeksleme izni, tam metni yeniden yayımlama izni anlamına gelmez.

## Uygulama sırası

1. Mevcut Tavily, Wikipedia, Crossref ve Europe PMC bağlantılarını koru ve servis sağlık kontrolleri ekle.
2. OpenAlex'i akademik keşif kaynağı olarak ekle; metadata'yı Crossref ile karşılaştır.
3. NCBI PubMed ve arXiv'i alan sınıflandırmasına göre ekle.
4. World Bank ve Eurostat veri setleri için yapılandırılmış istatistik adaptörleri oluştur.
5. NASA, USGS ve NOAA için bilim/yer bilimi adaptörlerini ayrı ayrı ekle.
6. Türkiye ve uluslararası resmî mevzuat kaynaklarını ülke/yargı alanı bazında ekle.
7. Her adaptörü örnek sorgular, timeout, 429, bozuk JSON, boş sonuç, tarih ve kaynak kimliği testleriyle doğrula.

## Resmî dokümantasyon

- [OpenAlex API](https://help.openalex.org/api/)
- [OpenAlex kimlik doğrulama ve kota](https://help.openalex.org/api/authentication/)
- [NCBI API'leri ve E-utilities](https://ncbi.nlm.nih.gov/home/develop/api/)
- [arXiv API User Manual](https://info.arxiv.org/help/api/user-manual.html)
- [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898599-indicator-api-queries)
- [Eurostat API](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access)
- [NASA Open APIs](https://api.nasa.gov/)
- [USGS API ve web servisleri](https://www.usgs.gov/sciencebase-instructions-and-documentation/api-and-web-services)
- [NOAA Climate Data API](https://www.ncdc.noaa.gov/cdo-web/webservices/v2)
- [National Weather Service API](https://www.weather.gov/documentation/services-web-api)

## Mevcut uygulama ile hedef katalog arasındaki fark (2026-12-27)

Bu bölüm mevcut Worker kaynak kodunun incelenmesine dayanır. Katalogda listelenen ancak aşağıdaki "mevcut" listesinde olmayan adaptörler henüz uygulama özelliği olarak kabul edilmemelidir.

### Şu anda Worker'da bağlı olan araştırma servisleri
- **Tavily:** tek genel arama sorgusu, advanced arama, en fazla 8 sonuç; sayfa içeriğinin bağımsız doğrulandığı anlamına gelmez.
- **Wikipedia:** Türkçe arama, hata durumunda İngilizce arama; arama snippet'i kullanılır. Tam makale içeriği ve güncelleme tarihi alınmıyor.
- **Crossref:** tek bibliyografik sorgu, 10 aday; DOI ve başlık kaydı ayrıca kontrol ediliyor. Metadata eşleşmesi içerik doğruluğu veya hakemlilik kanıtı değildir.
- **OpenAlex:** her araştırma isteğinde en fazla 8 akademik metadata kaydı; varsa ters indeksli özet yeniden oluşturulur. Hakemlilik doğrulanmaz.
- **Europe PMC:** biyomedikal sorgularda en fazla 6 kayıt; özet mevcutsa kullanılır. Biyomedikal sorgu yönlendiricisi artık tanımlı ve testli.
- **PubMed / E-utilities:** biyomedikal sorgularda en fazla 6 PMID; ESearch + EFetch XML ile başlık/özet/DOI alınır. Hakemlilik ayrıca doğrulanmaz.
- **arXiv:** bilim/teknoloji sorgularında en fazla 6 kayıt; açıkça ön baskı olarak etiketlenir, hakemli olduğu varsayılmaz.
- **İddia düzeyinde cevap kanıtı:** Araştırma cevabı JSON claim listesi olarak üretilir; her iddia için kaynak numarası ve birebir alıntı zorunludur. Alıntı ilgili kaynağın başlık/içeriğinde bulunmazsa iddia yanıta alınmaz; geçerli iddialar sistem tarafından kaynak numarasıyla oluşturulur.

OpenAlex, PubMed ve arXiv adaptörleri için mock servis sözleşme testleri CI'ya eklendi. Bunlar gerçek servis erişim testi değildir; canlı bağlantı, kota ve yanıt şeması staging'de ayrıca doğrulanmalıdır.

### Kritik araştırma sınırlamaları
1. Araştırma başlatma kararı artık açık araştırma/güncellik sinyallerine ek olarak Türkçe ve bazı uluslararası dillerdeki olgusal soru kalıplarını da tanır; kişisel hafıza, sohbet ve belirli yaratıcı istekler araştırma yolundan çıkarılır. Yine de bu deterministik sezgisel sınıflandırmadır, tam semantik soru planlayıcı değildir.
2. Sorgu artık ilk cümlede kesilmez; kullanıcının tam isteği normalize edilip en fazla 300 karaktere kadar korunur. Ancak çok parçalı istekler henüz ayrı alt sorgulara ayrılmıyor.
3. Genel web araması hâlâ tek sorguyla yürütülür; İngilizce/yerel dil çevirisi, eşanlamlılar, ülke/yargı alanı ve alternatif sorgular sistematik üretilmez.
4. Tavily sonucu ve Wikipedia snippet'i dışında çoğu genel web kaynağının orijinal sayfası ayrıca alınmıyor. Arama snippet'inden iddia kanıtı çıkarılması sınırlıdır.
5. Kaynaklar aynı haber ajansının kopyaları, aynı basın açıklamasını kullanan siteler veya aynı araştırma grubunun tekrarları olabilir. Alan adı sayısı bağımsız doğrulama değildir.
6. İlk claim-level doğrulayıcı artık her atomik iddia için kaynak numarası ve en az 20 karakterlik birebir alıntı ister; alıntı kaynakta yoksa iddiayı yanıta almaz. Bununla birlikte alıntının iddiayı mantıksal olarak destekleyip desteklemediğini tam otomatik kanıtlamaz; entailment değerlendirmesi ve insan etiketli benchmark hâlâ gereklidir.
7. Kaynak çelişkisi denetimi PR #5'te yalnızca aynı dört kaynaklık semantik gruptaki adayları karşılaştırıyor. Farklı gruplar arasında ve çok sayıda kaynağın ortak iddia grafiğinde karşılaştırma yok.
8. Akademik kayıtların yayın türü, çalışma tasarımı, popülasyon, ölçüt, ülke ve metodoloji bilgileri tam yapılandırılmış değil. Hiçbir yeni adaptör hakemlilik doğrulaması iddia etmiyor.
9. Kaynak havuzu 20 sonuçta kesiliyor. Bu, tüm bulunan kanıtların sistematik kapsamlı biçimde tarandığı anlamına gelmez.
10. Dış servislerden biri hata verdiğinde diğerleriyle devam ediliyor; fakat kullanıcıya araştırma kapsamının hangi alanlarda eksik kaldığı ve bunun cevabı nasıl sınırladığı daha güçlü biçimde aktarılmalı.

### Araştırma motorunun hedef mimarisi

Her araştırma isteği aşağıdaki kontrollü işlem hattından geçmelidir:

1. **İstek sınıflandırma:** olgusal / güncel / akademik / hukuki / sağlık / finans / istatistik / karşılaştırma / kişisel / yaratıcı. Yanlışlıkla web'e gitmek kadar, araştırma gereken soruyu araştırmasız cevaplamak da hata kabul edilir.
2. **Soru ayrıştırma:** ana soru, alt sorular, zaman aralığı, ülke/yargı alanı, dil, popülasyon, ölçüt ve kullanıcı kısıtları ayrı alanlara ayrılır. Belirsizlik cevap doğruluğunu etkiliyorsa tek gerekli açıklama sorusu sorulur.
3. **Çok dilli sorgu planı:** özgün dil + İngilizce + ilgili ülkenin resmî dilinde sorgular; eşanlamlılar ve kontrollü alternatifler. Her sorgunun neden üretildiği loglanır.
4. **Alan yönlendiricisi:** akademik, resmî mevzuat, sağlık, ekonomi, istatistik, bilim, tarih ve güncel haber için ilgili birincil kaynak adaptörleri seçilir. Kaynaklar konu dışı ise çağrılmaz.
5. **Paralel keşif ve kontrollü genişletme:** kaynak başına timeout, concurrency, 429 backoff, retry budget, sonuç sınırı ve maliyet/ücretsiz kullanım kontrolü. Bir servis hatası diğer kaynakları durdurmaz.
6. **Orijinal kaynağa erişim:** mümkün olduğunda yayıncı/resmî sayfanın metadata'sı ve izin verilen içerik alınır. Arama snippet'i ile tam metin/özet birbirinden açıkça ayrılır.
7. **Kimlik ve tarih doğrulama:** canonical URL, DOI, PMID, arXiv ID, dataset ID, yayın tarihi, güncelleme tarihi, retrieval timestamp ve versiyon.
8. **Kaynak bağımsızlığı:** aynı yayıncı, ajans, basın açıklaması, veri seti veya atıf zincirinden türeyen kopyalar kümelenir. Domain sayısı bağımsız kaynak sayısı olarak sunulmaz.
9. **İddia-kaynak eşleştirme:** cevap taslağındaki atomik iddialar için kaynak kanıt pasajı saklanır; desteklemeyen atıf reddedilir. Her iddia supported / partially_supported / contradicted / unsupported olarak etiketlenir.
10. **Çelişki ve kapsam analizi:** aynı estimand/popülasyon/zaman/metodoloji karşılaştırılır; gerçek çelişki, kapsam farkı ve yöntem farkı ayrılır. Kaynak grupları arasında da karşılaştırma yapılır.
11. **Kanıt eşiği ve cevap kararı:** kritik alanlarda tek zayıf kaynakla kesin hüküm verilmez. Kanıt yetersizse cevap daraltılır veya abstain edilir; bulunan bilgi ile bilinmeyen alanlar ayrılır.
12. **Cevap ve denetlenebilir kaynakça:** doğrudan cevap, yöntem, kanıt, sınırlılık ve tarih; her önemli iddia yanında doğru kaynak. Araştırma başarısızlıkları kullanıcıya açıkça gösterilir.

### Kaynak genişletme öncelikleri

İlk etapta yalnızca ücretsiz/açık erişim ve resmi API şartları doğrulanmış adaptörler:

| Öncelik | Alan | Adaptör | Amaç |
|---|---|---|---|
| P0 | Genel web | Mevcut Tavily + orijinal sayfa alımı | Arama sonucunu sayfa içeriğiyle karşılaştırma |
| P0 | Soru planlama | Çok dilli query planner | Tek sorgu/ilk cümle sınırlamasını kaldırma |
| P0 | Atıf | İlk claim-evidence validator eklendi | Her iddia için birebir kaynak alıntısı; mantıksal entailment ve benchmark devam ediyor |
| P1 | Akademik | OpenAlex | Crossref'ten bağımsız akademik keşif ve yayın grafiği |
| P1 | Biyomedikal | NCBI PubMed | Europe PMC ile çapraz indeksleme |
| P1 | Bilim/teknoloji | arXiv | Ön baskıların ayrı türde bulunması |
| P1 | Resmî istatistik | World Bank, Eurostat | Ülke, gösterge, birim ve dönem tanımlı veri |
| P1 | Türkiye mevzuatı | Resmî Gazete / Mevzuat Bilgi Sistemi | Birincil mevzuat ve yürürlük tarihi |
| P2 | Uluslararası hukuk | EUR-Lex ve resmî ülke portalları | Yargı alanına göre mevzuat |
| P2 | Bilim/çevre | NASA, USGS, NOAA | Alan verisi ve ölçüm metadata'sı |
| P2 | Sağlık rehberleri | WHO ve ulusal sağlık kurumları | Klinik rehber / halk sağlığı kaynakları |

### Kaynak kabul ve kalite kapısı

Her yeni adaptör için otomatik sözleşme testleri zorunludur: başarılı sonuç, boş sonuç, bozuk JSON, timeout, 429, 5xx, eksik metadata, yinelenen kayıt, yanlış dil, tarih sınırı, hatalı DOI/ID ve kaynak içi prompt injection. API lisansı, ticari kullanım, hız sınırı, atıf ve veri saklama koşulları belgelenmeden adaptör etkinleştirilmez. Ücretli anahtar veya ön ödeme gerektiren kaynaklar abonelik geliri oluşmadan kullanılmaz.

### Ölçülebilir cevap kalitesi

- Her test sorusu için gold answer / kabul edilebilir yanıt aralığı ve kaynak seti tutulur.
- Claim-level citation precision ve recall ölçülür.
- Desteksiz iddia oranı, yanlış kesinlik oranı, araştırma gerektiği halde araştırma yapmama oranı ölçülür.
- Kaynak erişim başarısı, kaynak başına timeout/429, sorgu kapsama oranı ve cevap gecikmesi izlenir.
- Türkçe ve İngilizce başta olmak üzere çok dilli benchmark setleri hazırlanır.
- Yüksek riskli alanlar ayrı benchmark ve daha yüksek kanıt eşiğine sahip olur.
- Model veya prompt değişikliğinde regresyon benchmark'ı çalıştırılmadan sürüm kabul edilmez.

**Yayın engeli:** Kaynak numarasının varlığını kontrol etmek tek başına yeterli değildir. İddia düzeyinde kaynak desteği ve araştırma gerektiren soruların doğru biçimde araştırma yoluna girdiği kanıtlanmalıdır.

### Canlı servis erişim kontrolü
- `scripts/smoke-research-sources.mjs` ve `.github/workflows/research-source-smoke.yml` eklendi.
- 2026-12-27 tarihli PR doğrulamasında OpenAlex, Crossref, Europe PMC, PubMed E-utilities (ESearch + EFetch), arXiv ve Wikipedia gerçek internet çağrılarıyla başarılı yanıt verdi.
- Bu kontrol yalnızca servis erişimi ve yanıt şemasını doğrular; kaynakların konuya uygunluğunu, iddiaları desteklediğini veya araştırma motorunun doğru cevap ürettiğini kanıtlamaz.
- İş akışı günlük zamanlanmıştır; Tavily anahtarı GitHub Actions'a aktarılmadığı için Tavily canlı smoke testine dahil değildir. Tavily, Cloudflare Worker runtime secret'ı üzerinden çalışır.
