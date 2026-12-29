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
