# AlBiDu AI — İlk Teknik Envanter ve Yayın Kalitesi Denetimi

**Denetim tarihi:** 2026-12-27  
**İncelenen taban:** main @ 879b04b48a68288d5c70637e00b22bd8183847e6  
**Kapsam:** Depoda bulunan kaynak kodu, migration'lar, otomasyon iş akışları ve açık PR'lar.  
**Önemli sınır:** Bu rapor canlı Supabase şemasına, Cloudflare hesap ayarlarına, gizli değişkenlere veya üretim kullanıcı verilerine doğrudan erişim sağlamaz. Depoda bulunmayan bir migration'ın canlı veritabanında kesinlikle bulunmadığı varsayılmamıştır.

## 1. Sistem envanteri

### Frontend
- Ana arayüz tek `index.html` dosyasında; yaklaşık 2.585 satır ve 103 KB.
- Supabase JS istemcisiyle oturum açma/kayıt, kullanıcı ayarları, sohbet geçmişi, görevler ve uygulama içi bildirimler yönetiliyor.
- Sohbet geçmişi bulut tarafında `public.conversations` tablosuna dayanıyor. Ana dalda `20261226_user_tracking_admin.sql` migration'ı bu tabloyu ve kullanıcı bazlı RLS politikalarını zaten tanımlıyor.
- Tarayıcı `localStorage` kullanımı aktif sohbet kimliği ve çalışma alanı tercihleri için mevcut. PR #7 ayrıca tüm sohbet mesajlarını hesaba göre anahtarlanmış yerel önbelleğe yazmayı öneriyor.
- Frontend'de gerçek uçtan uca tarayıcı testi veya test paketi/bağımlılık manifesti görülmedi.

### Cloudflare Worker
- `worker/src/index.js` tek dosyada yaklaşık 2.554 satır; mevcut kaynak başlığı v3.9.
- Supabase Auth üzerinden Bearer token doğrulaması yapıyor.
- Normal sohbet, görev/hatırlatma oluşturma, hafıza listeleme/güncelleme/silme, araştırma, semantik kaynak sınıflandırma ve DOI doğrulama aynı Worker içinde bulunuyor.
- Dış servis isteklerinin bir bölümünde zaman aşımı ve Crossref için yeniden deneme var.
- Worker'da genel kullanıcı/istemci bazlı istek hız sınırı veya günlük sohbet kotası uygulamasına dair bir mekanizma bulunamadı.
- Görev oluşturma sırasında aktif görev sayısı kontrolü var; nihai üç-görev sınırı ayrıca PostgreSQL trigger'ıyla korunuyor.

### Supabase / veritabanı
Depoda üç migration bulundu:
1. `20261226_user_tracking_admin.sql`: profiller, sohbetler, kullanıcı ayarları, yönetici denetim kayıtları ve RLS/RPC.
2. `20261227_reminders_tasks.sql`: görevler, uygulama içi bildirimler, RLS ve zamanı gelen hatırlatmaları işleyen RPC.
3. `20261227_active_task_limit.sql`: yönetici hariç hesap başına üç aktif görev kuralı ve eşzamanlılık için advisory lock trigger'ı.

Ek bulgular:
- Worker `user_memories` tablosunu kullanıyor; ancak bu tabloyu oluşturan migration mevcut depo ağacında bulunamadı. Canlı veritabanında manuel oluşturulmuş olabilir; canlı şema doğrulanmalı.
- Depoda ödeme, abonelik, cüzdan, kullanım sayacı ve günlük ücretsiz sohbet kotası için çalışan migration/uygulama akışı bulunamadı.
- `supabase/tests/verify_task_limits.sql` manuel çalıştırılabilecek bir SQL testidir; GitHub kalite iş akışı bunu gerçek veritabanına bağlanıp otomatik çalıştırmıyor.

### Görevler ve hatırlatmalar
- Görevler ve hatırlatmalar Supabase'de kalıcı tutuluyor.
- Cloudflare Cron her dakika çalışacak şekilde tanımlı; Worker zamanı gelen hatırlatmaları Supabase RPC üzerinden uygulama içi bildirim kaydına dönüştürüyor.
- Arayüz bildirim kutusunu dakikada bir yeniliyor.
- Depoda e-posta, SMS veya işletim sistemi push bildirimi teslim altyapısı görülmedi. Bu nedenle mevcut özellik “uygulama içi bildirim” olarak tanımlanmalı; cihaz bildirimi teslim edildiği iddia edilmemeli.
- Zaman dilimi/tekrar mantığı için SQL ve statik kontroller var; gerçek zamanlı cron teslim testi yok.

### Araştırma ve hafıza
- Worker kaynaklarında Tavily, Wikipedia, Crossref ve Europe PMC entegrasyonları bulunuyor.
- DOI kontrolü Crossref bibliyografik eşleşmesini doğruluyor; bu, hakemlilik veya bilimsel kalite kanıtı değildir.
- Semantik ilgililik değerlendirmesi model çıktısına dayanıyor; PR #5 kanıt alıntısı doğrulaması, kaynak güven düzeyi ve olası çelişki kontrolü ekliyor.
- PR #5'in bilinen sınırı: çelişki adayları mevcut dört kaynaklık gruplar içinde karşılaştırılıyor; farklı gruplara düşen kaynaklar karşılaştırılmayabilir.
- Hafıza kullanıcı kimliğine göre sorgulanıyor ve kullanıcı ayarı okunamazsa hafıza kapalı kabul ediliyor. Bununla birlikte hafıza kayıtlarının kökeni/doğrulama seviyesi ve hassas veri filtresinin kapsamı ayrıca denetlenmeli.

## 2. Dağıtım ve kalite altyapısı
- `.github/workflows/quality.yml` ana dalda HTML doctype, yinelenen ID, satır içi JavaScript sözdizimi ve Worker sözdizimi kontrolleri yapıyor.
- Worker dağıtımı manuel `workflow_dispatch` ile başlıyor ve `CLOUDFLARE_DEPLOY_ENABLED=true` değişkeniyle ayrıca kapılandırılmış.
- `wrangler.toml` Worker giriş dosyasını ve AI binding'ini tanımlıyor; Cron her dakika.
- `ai-maintenance.yml` manuel ve varsayılan olarak kapalı; ayrıca OpenAI API anahtarı/harcaması gerektiriyor. Bu, mevcut otomatik bakımın etkin olduğu anlamına gelmiyor.
- `AUTOMATIC_DEPLOYMENT.md` içinde üretim Worker kaynağının depoda olmadığı yazıyor; oysa `worker/src/index.js` mevcut. Bu belge ile kaynak ağacının durumu çelişiyor ve düzeltilmeli.
- Staging ortamı, otomatik E2E, yük/dayanıklılık, güvenlik regresyonu, üretim sağlık/SLO ve rollback tatbikatı için çalışan bir süreç depoda görünmüyor.

## 3. Kritik tutarlılık ve risk bulguları

| Öncelik | Bulgu | Kanıt / etki | Gerekli işlem |
|---|---|---|---|
| Kritik | Admin kimliği tek kaynaktan yönetilmiyor | Frontend yönetici panelini `app_metadata.role` ile gösteriyor; Worker `ADMIN_EMAIL` ile karar veriyor; SQL RPC `app_metadata.role` kontrol ediyor; görev kotası SQL'i e-posta sabiti kullanıyor. Yetki/arayüz/kota davranışı ayrışabilir. | Tek bir güvenilir rol kaynağı belirle; tüm katmanları aynı politikaya bağla; pozitif ve negatif yetki testleri ekle. |
| Yüksek | Sohbet geçmişi için açık PR #7 migration'ı mevcut migration'ı tekrar ediyor | Ana dalın 20261226 migration'ı zaten conversations tablosunu ve RLS'yi kuruyor. PR #7'nin ilk sürümündeki yinelenen migration denetim sırasında kaldırıldı; güncel PR mevcut ana migration'ı test ediyor. | PR #7 migration'ını kaldır veya mevcut migration standardıyla uyumlu, tüm eski politikaları güvenli biçimde temizleyen idempotent tasarıma dönüştür. |
| Yüksek | PR #7 eş-ID senkronizasyonu | İlk sürümde daha yeni yerel kayıt, aynı kimlikteki bulut kaydına geri senkronize edilmiyordu. | PR dalında düzeltildi; daha yeni yerel/bulut, yerel-only ve cloud-only davranış testleri eklendi. Gerçek tarayıcı E2E hâlâ gerekli. |
| Yüksek | Sohbet önbelleği mesajları localStorage'da açık metin tutuyor | Tarayıcı profiline erişen kişi veya XSS, yerel sohbet içeriğini okuyabilir. | Veri saklama/temizleme davranışını belgele; güvenlik modelini değerlendir; mümkünse IndexedDB ve kullanıcı kontrollü yerel saklama/temizleme politikası tasarla. |
| Yüksek | Worker genel rate limit ve günlük sohbet kotası görünmüyor | Normal sohbet uç noktası kimlik doğruluyor fakat kullanıcı başına hız/kullanım sayacı bulunamadı. Ücretsiz kota ve kötüye kullanım maliyeti kontrol edilemiyor. | Sunucu tarafı atomik kota, hız sınırı, idempotency ve abuse kontrolleri tasarla. |
| Yüksek | Hafıza tablosu migration'ı depoda yok | Worker `user_memories` tablosunu okuyor/yazıyor; yeniden kurulum ve şema denetimi tekrarlanabilir değil. | Şema, unique constraint, RLS, indeks ve migration sahipliğini ekle; canlı şemayla karşılaştır. |
| Orta | Otomatik testler çoğunlukla statik | Kaynak kodunda metin arayan kontroller gerçek davranışı veya servis entegrasyonunu kanıtlamaz. | Worker handler testleri, Supabase RLS entegrasyonu, Playwright E2E ve hata enjeksiyonu ekle. |
| Orta | Hatırlatma teslimi yalnızca uygulama içi | Cron veritabanına bildirim kaydı koyuyor; push/e-posta/SMS teslimi görülmüyor. | Ürün vaadini açık tut; dış bildirim kanalı istenirse ayrı onay ve tasarım. |
| Orta | Kaynak/Worker monolitik | Frontend tek HTML; Worker tek JS dosyasında çok sayıda sorumluluk taşıyor. Değişiklik çakışması ve regresyon riski yükseliyor. | Davranış testleri kurulduktan sonra modülerleştirmeyi kademeli yap. |
| Orta | Dağıtım dokümanı kaynakla çelişiyor | AUTOMATIC_DEPLOYMENT.md üretim Worker kaynağının depoda olmadığını söylüyor; dosya mevcut. | Gerçek canlı Worker sürümüyle karşılaştırıp belgeyi güncelle. |

## 4. Açık düzeltme taleplerinin durumu
Denetim sırasında PR #5, #6, #7 ve #8 açık ve birleştirilmemiş olarak görüldü. Bunlar canlı sistemde uygulanmış düzeltmeler değildir.

- PR #5: araştırma kanıtı, kaynak güveni ve çelişki kontrolleri. Dört kaynaklık karşılaştırma sınırı devam ediyor.
- PR #6: aile adı sorularında hatalı/yer tutucu hafıza değerlerini reddediyor; ancak geçerli görünen yanlış bir değerin kökenini kanıtlamıyor.
- PR #7: yerel sohbet önbelleği ve bulut birleştirmesi; yinelenen migration kaldırıldı, eş-ID senkronizasyonu için davranış testi eklendi. CI başarılı; gerçek tarayıcı E2E ve canlı Supabase doğrulaması bekliyor.
- PR #8: beklenmeyen Worker hatalarını güvenli HTTP 500 JSON yanıtına çeviriyor; test artık Worker handler'ını sahte Supabase/AI bağımlılıklarıyla çalıştırıp 401 ve güvenli 500 davranışını doğruluyor. Gerçek servis entegrasyonu ayrıca gerekli.

## 5. Sonraki uygulama sırası
1. Canlı Supabase şemasını ve Cloudflare üretim Worker sürümünü depo kaynaklarıyla karşılaştır.
2. Admin rolü, hafıza şeması, sohbet geçmişi ve kota tasarımlarını tek sözleşmede birleştir.
3. PR #5–#8'i ayrı ayrı değil, tek bir entegrasyon dalında birlikte test et; çakışan/tekrarlayan migration'ları düzelt.
4. Gerçek davranış testleri: Worker auth/error/task/memory/research; iki kullanıcı arasında RLS izolasyonu; sohbet refresh ve offline/online senkronizasyonu.
5. Playwright E2E: kayıt, giriş, sohbet, yenileme, geçmiş, ayarlar, hafıza, görev, bildirim ve araştırma.
6. Hata enjeksiyonu, rate-limit, eşzamanlı kota, yük ve servis kesintisi testleri.
7. Staging, gözlemlenebilirlik, geri alma ve yayın onay kapıları.

## 6. Yayın kapısı
Kritik güvenlik/veri kaybı/yanlış kişisel bilgi testleri geçmeden yayın yok. Gerçek veritabanı veya üretim üzerinde yapılan her işlem ayrıca yetkilendirilmeli. Bu denetim sırasında hiçbir PR birleştirilmedi, migration uygulanmadı ve üretime dağıtım yapılmadı.
