# AlBiDu AI hukuki belgeler – yayın kapısı

Bu klasör ve kök dizindeki HTML belgeleri taslaktır. Hukuki inceleme ve üretim veri akışı doğrulaması tamamlanmadan yürürlüğe alınmamalıdır.

## Belgeler
- /kvkk-aydinlatma.html
- /gizlilik.html
- /kullanim-kosullari.html
- /cerezler.html

## Yayın öncesi zorunlu doğrulamalar
1. Üretim Supabase projesinin bölgesi, veri işleyen sözleşmeleri ve kimlik/veri saklama ayarları.
2. Cloudflare AI/Workers veri işleme ve saklama koşulları.
3. Gerçekten etkin tüm model, arama, analiz, dosya ve OAuth sağlayıcıları; her birine giden veri alanları.
4. Sohbet, dosya, görev, hafıza, güvenlik ve entegrasyon verileri için saklama/silme/yedek imha süreleri.
5. Üretim çerezleri, localStorage/sessionStorage anahtarları, analitik/reklam etiketleri ve rıza mekanizması.
6. KVKK m.9 kapsamında her yurt dışı aktarımın alıcısı, ülkesi ve uygun aktarım mekanizması.
7. Hesap kapatma, veri sahibi başvurusu ve entegrasyon iptalinin uçtan uca testleri.
8. Tüketici sözleşmeleri, ödeme sağlayıcısı, fiyat gösterimi, yenileme, cayma ve iade süreçleri.
9. Veri sorumlusunun ticari/vergisel kimliği ve varsa temsilci/iletişim süreçleri.
10. Avukat veya KVKK alanında yetkin hukuk uzmanının yazılı incelemesi.

## Google OAuth marka ayarları
Google OAuth Privacy Policy ve Terms of Service URL alanlarına yalnızca hukuki inceleme tamamlandıktan ve belgeler nihai hale getirildikten sonra şu kök URL'ler girilmelidir:
- https://aslanoglu83-cloud.github.io/albidu-ai/kvkk-aydinlatma.html
- https://aslanoglu83-cloud.github.io/albidu-ai/kullanim-kosullari.html

Taslak sayfalar Google doğrulama gerekliliklerini karşıladığı veya kamuya açık üretim OAuth onayının hazır olduğu şeklinde sunulamaz.

## Teknik veri akışı incelemesi
- [DATA-FLOW-REVIEW.md](./DATA-FLOW-REVIEW.md): kaynak kodunda doğrulanan veri kategorileri, saklama katmanları, harici sağlayıcı akışları ve yayın engelleri. Bu iç teknik inceleme hukuki uygunluk görüşü değildir.
