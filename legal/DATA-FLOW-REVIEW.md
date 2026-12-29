# AlBiDu AI – teknik veri akışı incelemesi (yayın öncesi iç belge)

**İnceleme tarihi:** 29 Aralık 2026  
**İncelenen dal:** `feature/integration-platform-foundation-main`  
**Kapsam:** `index.html`, `worker/src/index.js`, `worker/src/integrations-api.js`, ilgili Supabase migration dosyaları ve Wrangler yapılandırmaları.

Bu belge bir KVKK uygunluk görüşü değildir. Kodda görülen davranışları, henüz kanıtlanmamış üretim davranışlarından ayırır. Üretim ortamında etkinleştirilmiş servisler ve gerçek veri konumları ayrıca doğrulanmalıdır.

## 1. Kaynak kodunda doğrulanan veri katmanları

| Veri kategorisi | Kodda görülen işleme / saklama | Kaynak |
|---|---|---|
| Hesap kimliği ve e-posta | Supabase Auth; `profiles` tablosunda e-posta, kayıt ve son oturum bilgisi | `index.html`; `20261226_user_tracking_admin.sql` |
| Sohbet başlıkları ve mesajlar | Kullanıcıya ait `conversations` satırına JSON mesaj dizisi ve güncelleme zamanı ile upsert; son 50 sohbet okunur | `index.html` saveConversation/loadConversations |
| Kullanıcı ayarları | `user_settings.settings`: tema, talimatlar, hakkında bilgisi ve hafıza tercihi | `index.html`; `20261226_user_tracking_admin.sql` |
| Kalıcı hafıza | `user_memories` tablosundan kullanıcıya ait kayıtlar okunur/yazılır/silinir; değer başına 500 karakter, model bağlamına aktarım sınırı 3.000 karakter | `worker/src/index.js` |
| Görev ve hatırlatmalar | `user_tasks` ve `user_notifications`: başlık, açıklama, zaman, saat dilimi, tekrar ve okundu bilgileri | `index.html`; `20261227_reminders_tasks.sql` |
| Çalışma alanı | Projeler, kitaplık ve kod öğeleri kullanıcı anahtarıyla tarayıcı `localStorage` alanında; kaynak kod yorumuna göre bulut senkronizasyonu etkin değil | `index.html` |
| Sabitlenmiş öğeler ve aktif sohbet seçimi | Tarayıcı `localStorage` | `index.html` |
| Entegrasyon bağlantı bilgileri | Sağlayıcı, izin kapsamları, sağlayıcı hesap referansı ve bağlantı zamanı `integration_connections` tablosunda | `20261228_integration_platform.sql`; `integrations-api.js` |
| OAuth belirteçleri | Access/refresh token şifrelenerek `integration_credentials` tablosunda ciphertext/IV/key-version alanlarıyla saklanır; istemci rollerine doğrudan erişim verilmez | `20261228_integration_platform.sql`; `integrations-api.js` |
| OAuth işlemleri | State hash, şifreli PKCE verifier, yönlendirme URI'si ve sona erme zamanı `integration_oauth_transactions` tablosunda | `20261228_integration_platform.sql` |
| Entegrasyon denetim kayıtları | Kullanıcı, sağlayıcı, işlem, sonuç, istek kimliği ve güvenli metadata | `20261228_integration_platform.sql` |

## 2. Yapay zekâ ve harici sağlayıcılara veri akışı

- Ön yüz, kullanıcı mesajını, önceki sohbetten en fazla 20 mesajı ve kişiselleştirme/hafıza bağlamını Worker'a gönderir.
- Eklenen dosyalar için incelenen ön yüz akışında dosya adı ve çıkarılan metin, kullanıcı mesajı bağlamına eklenerek Worker'a gönderilir. Bu akışta dosya binary içeriğinin ayrı bir dosya deposuna yüklendiği görülmemiştir.
- Worker, normal sohbet yanıtı için Cloudflare Workers AI binding'i üzerinden `@cf/openai/gpt-oss-20b` modelini çağırır.
- Araştırma yönlendirmesi ilgili sorguları Tavily, Wikimedia/Wikipedia, Crossref ve Europe PMC kaynaklarına gönderebilir. Her isteğin hangi alanları gönderdiği ve sağlayıcı tarafındaki saklama süreleri ayrıca sağlayıcı belgeleri/sözleşmeleriyle teyit edilmelidir.
- Google Workspace, GitHub ve Slack OAuth bağlantıları için altyapı bulunur. Kaynak kodundaki varlık, tüm sağlayıcıların üretimde açık veya tüm akışların uçtan uca test edilmiş olduğu anlamına gelmez.
- Sohbet yanıtlarının model sağlayıcısında eğitim amacıyla kullanılıp kullanılmadığına ilişkin sözleşmesel/hesap düzeyinde doğrulama bu kod incelemesinden çıkarılamaz.

## 3. Saklama ve silme incelemesi

**Bulgu:** İncelenen migration ve kod parçalarında sohbet, profil, ayar, hafıza, görev, bildirim ve entegrasyon denetim verileri için genel ve kategori bazlı bir saklama-imha takvimi tespit edilmedi.

**Sınırlı istisna:** OAuth başlatma kodu, süresi geçmiş OAuth işlemlerini temizlemek için 24 saatlik bir kesim zamanı kullanıyor. Bu, diğer veri kategorileri için saklama politikası değildir.

**Önemli ayrım:** Bazı tabloların `auth.users` silinmesine bağlı `ON DELETE CASCADE` ilişkileri vardır. Bu şema davranışı tek başına kullanıcıya açık, doğrulanmış bir hesap silme talebi sürecinin veya yedeklerden silme garantisinin bulunduğunu kanıtlamaz.

Yayın öncesinde aşağıdakiler teknik olarak uygulanmalı ve test edilmelidir:
1. Her tablo/veri kategorisi için amaç, hukuki sebep, saklama süresi ve imha yöntemi.
2. Hesap kapatma/silme talebinin Auth, ilişkili tablolar, entegrasyon belirteçleri, görevler ve yedekler üzerindeki etkisi.
3. Sohbet bazlı silme ve kullanıcı hafızası temizleme akışının kapsamı.
4. OAuth bağlantısını kesmenin sağlayıcı tarafı token revoke sonucuyla doğrulanması.
5. Log, hata kaydı, yedek ve üçüncü taraf sağlayıcılardaki saklama süreleri.

## 4. Yurt dışına aktarım ve sağlayıcı sözleşmeleri

Kodda servis adı veya API endpoint'i bulunması, verinin hangi ülkede işlendiğini veya hangi KVKK aktarım mekanizmasının kullanıldığını kanıtlamaz. Üretim Supabase projesi bölgesi, Cloudflare ürün koşulları, AI sağlayıcı koşulları, araştırma sağlayıcılarının veri konumları ve Google/GitHub/Slack sözleşmeleri belge üzerinden doğrulanmalıdır.

Her alıcı için veri kategorisi, aktarım amacı, ülke/bölge, alt işleyenler, saklama süresi, güvenlik tedbirleri ve KVKK m.9 aktarım mekanizması kaydedilmelidir.

## 5. Üretim yayını için engeller

- Üretim ortamındaki tüm sağlayıcı ve özelliklerin etkinlik matrisi henüz kanıtlanmış değil.
- Veri kategorisi bazında saklama ve imha süreleri yok.
- Yurt dışı aktarım envanteri ve hukuki mekanizmalar tamamlanmadı.
- Hesap silme ve tüm katmanlardan veri silme uçtan uca test edilmedi.
- Çerez/localStorage envanteri üretim tarayıcı testleriyle tamamlanmadı.
- Google OAuth marka sayfasındaki Privacy Policy ve Terms URL alanları boş; taslak sayfalar bu alanlara henüz girilmemeli.
- Hukuk uzmanı incelemesi ve veri sorumlusu/işletme kimliği teyidi bekleniyor.

**Yayın kapısı:** Bu eksikler kapanmadan hukuki sayfalar nihai metin olarak işaretlenmemeli, taslak uyarısı/noindex koruması kaldırılmamalı, Google OAuth doğrulama URL'leri bu taslaklara bağlanmamalı ve PR #12 üretime alınmamalıdır.

## 6. Kullanıcı tarafından silme işlemleri – kod incelemesi

**29 Aralık 2026 tarihli ek kontrol:**

- Sohbet silme özelliği bu dalda eklendi: kullanıcı açık onay verir; silme sorgusu hem sohbet kimliği hem doğrulanmış oturumun kullanıcı kimliğiyle sınırlandırılır; silinen satırın gerçekten döndüğü doğrulanır. Aktif sohbet temizlenir ve yerel sabitlenmişler listesinden çıkarılır. Bu değişiklik henüz canlıya alınmış değildir; GitHub Actions regresyon kontrolü beklenmektedir.
- Görev tablosunda kullanıcıya ait satırları silen RLS politikası ve authenticated DELETE yetkisi vardır.
- Bildirim tablosunda istemci DELETE işlemi açıkça engellenmiştir. Bu dalda `notifications.delete` ve açık onay gerektiren `notifications.clear` Worker eylemleri eklenmiştir. Sorgular doğrulanmış `authenticatedUser.id` ile sınırlandırılır; tekil silmede silinen satırın döndüğü kontrol edilir. Ayarlar/çalışma alanı arayüzünde tekil ve toplu silme kontrolleri vardır. Bu kod değişikliği CI yapısal kontrollerinden geçmiştir; staging Supabase üzerinde gerçek satırlarla uçtan uca doğrulama henüz yapılmamıştır.
- Worker tarafında `memory.list`, `memory.update`, `memory.delete` ve açık onay gerektiren `memory.clear` arayüzleri bu dalda eklenmiştir. Kullanıcı oturumunun Bearer token'ı kullanılır. Ancak `user_memories` tablosunun oluşturulması ve FK/RLS yapısı takip edilen migration'larda bulunmadığından gerçek veritabanı uyumluluğu ayrıca doğrulanmalıdır.
- Entegrasyon bağlantısını kesme eylemi yerel şifreli kimlik bilgilerini siler ve sağlayıcı token iptal sonucunu `confirmed / not_confirmed / failed` olarak raporlar. Sağlayıcıda iptal teyit edilmemesi halinde kullanıcının sağlayıcı hesabındaki uygulama erişimini ayrıca kaldırması gerekebilir.
- Ayarlar arayüzünde hesap kapatma/silme eylemi bulunmamaktadır. Supabase Auth kullanıcısının silinmesiyle bazı ilişkili tablolar `ON DELETE CASCADE` üzerinden temizlense de bu, uygulama içinden doğrulanmış bir hesap silme süreci değildir.
- Takip edilen dosyalarda `user_memories` tablosunu oluşturan migration bulunamadı. Bu tablonun gerçek FK, RLS, yedek ve silme davranışı hedef Supabase şemasında ayrıca incelenmelidir.

## 7. Silme ve saklama yayın kapıları – güncel

1. Hesap silme akışı: yeniden kimlik doğrulama, açık onay, sunucu tarafında yetkili silme, ilişkili verilerin kapsamlı kontrolü, oturumun kapatılması ve sonuç bildirimi.
2. Silme envanteri: `auth.users`, `profiles`, `conversations`, `user_settings`, `user_memories`, `user_tasks`, `user_notifications`, entegrasyon tabloları ve ödeme/kota tablolarının gerçek şeması.
3. Kullanıcı bildirimlerini temizlemek için kontrollü sunucu tarafı eylem.
4. Yedekler, loglar, hata izleme ve üçüncü taraf sağlayıcılar için ayrı saklama/imha takvimi.
5. Her silme kategorisi için staging uçtan uca test ve başka kullanıcı verisine erişim engeli.
6. Üretim veritabanı şeması ve migration geçmişi doğrulanmadan hesap silme endpoint'i etkinleştirilmemelidir.
## 8. Migration dosyalarından çıkarılan hesap silme bağımlılıkları

**Kaynak sınırı:** Aşağıdaki maddeler yalnızca dalda takip edilen SQL migration dosyalarının tanımladığı ilişkileri gösterir. Bunlar üretim Supabase şemasının güncel ve eksiksiz olduğunun kanıtı değildir.

| Tablo | Migration'da görülen kullanıcı bağı | Silme açısından sonuç |
|---|---|---|
| `profiles` | `id -> auth.users(id) ON DELETE CASCADE` | Auth kullanıcısı silinirse profil satırı cascade ile silinir. |
| `conversations` | `user_id -> auth.users(id) ON DELETE CASCADE` | Sohbetler cascade ile silinir. |
| `user_settings` | `user_id -> auth.users(id) ON DELETE CASCADE` | Ayarlar cascade ile silinir. |
| `user_tasks` | `user_id -> auth.users(id) ON DELETE CASCADE` | Görev ve hatırlatma satırları cascade ile silinir. |
| `user_notifications` | `user_id -> auth.users(id) ON DELETE CASCADE` | Bildirimler cascade ile silinir; `task_id` ayrıca görev silinince SET NULL'dır. |
| `integration_connections` | `user_id -> auth.users(id) ON DELETE CASCADE` | Bağlantı satırı silinir; bağlı kimlik bilgileri ve refresh lock satırı kendi bağlantı FK'leri üzerinden cascade olabilir. |
| `integration_credentials` | `connection_id -> integration_connections(id) ON DELETE CASCADE` | Bağlantı silinirse şifreli token satırı cascade ile silinir. |
| `integration_oauth_transactions` | `user_id -> auth.users(id) ON DELETE CASCADE` | OAuth işlem kayıtları cascade ile silinir. |
| `integration_audit_log` | `user_id -> auth.users(id) ON DELETE CASCADE` | Entegrasyon denetim kayıtları kullanıcı silinince cascade ile silinir; yasal/operasyonel audit saklama ihtiyacı ayrıca karara bağlanmalıdır. |
| `integration_mcp_user_grants` | `user_id -> auth.users(id) ON DELETE CASCADE` | Kullanıcı izinleri cascade ile silinir. |
| `admin_audit_logs` | `admin_user_id -> auth.users(id)` üzerinde ON DELETE eylemi tanımlanmamış | Varsayılan FK davranışı silmeyi kısıtlar. Admin hesabı silme işlemi bu satırlar ele alınmadan başarısız olabilir. Audit kayıtlarını silmek yerine anonimleştirme/ayrı saklama gereksinimi hukuk ve güvenlik tarafından belirlenmelidir. |

### Şema boşlukları ve hesap silme engelleri

- Bu dalda `20261229170000_user_memories.sql` migration'ı eklendi: `user_memories` tablosu kullanıcıya CASCADE FK, `(user_id,memory_key)` benzersizliği, alan doğrulamaları ve istemci rollerine kapalı RLS/grant modeliyle tanımlanıyor. `supabase/tests/verify_user_memories_security.sql` staging sonrası şema ve yetki kontrolü için eklendi. Migration henüz staging veya üretim veritabanına uygulanmadı; gerçek tablo durumu ve test sonucu henüz doğrulanmış değil.
- Takip edilen migration'larda `payments`, `subscriptions`, `wallets`, `credit_transactions`, `usage_logs`, `webhook_events` veya `plans` tablolarının oluşturulması görülmemiştir. Bu adlar daha önce proje kapsamı/D1 planında geçmiştir; mevcut Supabase şemasında bulundukları varsayılamaz.
- `admin_audit_logs` ilişkisi admin hesabı silinmesini engelleyebilir. Denetim kayıtlarının saklanması ve kimlikten ayrıştırılması için açık bir politika gereklidir.
- Browser `localStorage` içinde tutulan proje/kitaplık/kod/sabitlenmiş/aktif sohbet verileri Auth cascade ile silinmez. Hesap kapatma akışında aynı tarayıcıdaki yerel veriler için ayrı temizleme ve çoklu cihaz davranışı tasarlanmalıdır.
- Harici sağlayıcı token iptali ile AlBiDu veritabanındaki ciphertext satırlarının silinmesi farklı işlemlerdir. Provider revoke teyidi alınamazsa bağlantı kesme akışı bunu açıkça bildirmelidir.
- Supabase Auth kullanıcı silinmesinin yedeklerdeki, PITR arşivlerindeki, loglardaki ve üçüncü taraf sağlayıcı kopyalarındaki veriyi aynı anda fiziksel olarak sildiği varsayılamaz.

### Kalıcı hafıza migration uygulama sırası

1. Yalnızca staging Supabase SQL Editor'de `supabase/tests/inspect_user_memories_preflight.sql` dosyasını çalıştır. Sonuçlarda tablo varsa kolon, tip, constraint, FK, RLS policy ve rol izinlerini incele.
2. Tablo mevcutsa migration'ı doğrudan çalıştırma. Mevcut şemayı migration beklentisiyle karşılaştır; veri/şema uyumsuzluğu varsa ayrı ve geriye uyumlu bir migration tasarla.
3. Tablo yoksa `supabase/migrations/20261229170000_user_memories.sql` dosyasını staging'de uygula.
4. Ardından `supabase/tests/verify_user_memories_security.sql` dosyasını çalıştır; tüm kontrollerin PASS verdiğini kaydet.
5. İki ayrı test kullanıcısıyla Worker üzerinden listele/ekle/güncelle/tekil sil/toplu sil senaryolarını doğrula. Bir kullanıcının başka kullanıcının UUID'siyle işlem yapamadığını ayrıca test et.
6. Bu kanıtlar olmadan üretime migration uygulama veya hesap silme işlevini etkinleştirme.

### Hesap silme endpoint'ini açmadan önce zorunlu doğrulamalar

1. Üretim ve staging için `information_schema`, `pg_constraint`, `pg_policies`, rol/grant ve migration geçmişi çıktılarıyla gerçek şema karşılaştırması.
2. `user_memories` ve ödeme/kota tablolarının gerçek sahibi, FK davranışı, RLS ve saklama yükümlülüklerinin tespiti.
3. Admin denetim kayıtları için silme/anonimleştirme/saklama kararı ve FK çözümü.
4. Auth hesabı silme için yakın zamanda yeniden kimlik doğrulama, açık onay, idempotent server-side orchestration, audit trail ve başarısız adımda güvenli tekrar.
5. Tarayıcı yerel verileri, OAuth token revoke, provider-side bağlantı kaldırma, yedek/PITR/log silme politikaları için ayrı işlem ve kullanıcıya açık sonuç.
6. İki test kullanıcısıyla hesap silme E2E testi: yalnızca hedef kullanıcının satırları silinmeli; başka kullanıcı verisi ve gerekli audit/finans kayıtları korunmalı.
7. Bu kontroller tamamlanmadan hesap silme API'si veya UI düğmesi yayınlanmamalıdır.
