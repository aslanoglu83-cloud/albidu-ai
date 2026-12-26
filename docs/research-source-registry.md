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
