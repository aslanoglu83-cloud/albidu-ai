export function buildAdminReadiness(env,request,language="tr") {
  const has = name => typeof env?.[name] === "string" && env[name].trim() !== "";
  const encryptionReady = (() => {
    try { return atob(String(env?.INTEGRATION_ENCRYPTION_KEY || "").replace(/-/g,"+").replace(/_/g,"/")).length === 32; }
    catch { return false; }
  })();
  const integrationRateLimitReady = !!env?.INTEGRATION_RATE_LIMITER && typeof env.INTEGRATION_RATE_LIMITER.limit === "function";
  const callbackReady = env?.INTEGRATION_OAUTH_REDIRECT_URI === new URL(request.url).origin + "/integrations/oauth/callback";
  const oauthStatus = prefix => {
    const missing = [];
    if (!has(prefix + "_CLIENT_ID")) missing.push("Client ID");
    if (!has(prefix + "_CLIENT_SECRET")) missing.push("Client Secret");
    if (!callbackReady) missing.push("OAuth callback");
    if (!encryptionReady) missing.push("encryption key");
    if (!integrationRateLimitReady) missing.push("rate limiter");
    return missing.length ? {status:"needs_configuration",missing} : {status:"ready",missing:[]};
  };
  const tokenConnectorStatus = () => {
    const missing = [];
    if (!encryptionReady) missing.push("encryption key");
    if (!integrationRateLimitReady) missing.push("rate limiter");
    return missing.length ? {status:"needs_configuration",missing} : {status:"ready",missing:[]};
  };
  const check = (id,labelTr,labelEn,status,detailTr,detailEn) => ({
    id,label:language === "en" ? labelEn : labelTr,status,
    detail:language === "en" ? detailEn : detailTr
  });
  const oauthChecks = [
    ["google","GOOGLE","Google Workspace"],
    ["github","GITHUB","GitHub"],
    ["slack","SLACK","Slack"],
    ["dropbox","DROPBOX","Dropbox"]
  ].map(([id,prefix,label]) => {
    const result = oauthStatus(prefix);
    const callbackUrl = new URL("/integrations/oauth/callback",new URL(request.url).origin).toString();
    const detailTr = result.status === "ready"
      ? "OAuth bilgileri, callback, şifreleme ve hız sınırı hazır."
      : "Eksik: " + result.missing.join(", ") + ". Worker secrets: " + prefix + "_CLIENT_ID, " + prefix + "_CLIENT_SECRET. Redirect URI: " + callbackUrl;
    const detailEn = result.status === "ready"
      ? "OAuth credentials, callback, encryption and rate limiter are configured."
      : "Missing: " + result.missing.join(", ") + ". Worker secrets: " + prefix + "_CLIENT_ID, " + prefix + "_CLIENT_SECRET. Redirect URI: " + callbackUrl;
    return check(id,label,label,result.status,detailTr,detailEn);
  });
  const tokenStatus = tokenConnectorStatus();
  const tokenDetailTr = tokenStatus.status === "ready"
    ? "Şifreli token saklama ve hız sınırı hazır; etkinleştirmek için hesap token'ı bağlayın."
    : "Eksik: " + tokenStatus.missing.join(", ");
  const tokenDetailEn = tokenStatus.status === "ready"
    ? "Encrypted token storage and rate limiting are ready; connect an account token to activate."
    : "Missing: " + tokenStatus.missing.join(", ");
  const supabaseAuthReady = has("SUPABASE_URL") && has("SUPABASE_PUBLISHABLE_KEY");
  const supabaseAdminReady = supabaseAuthReady && has("SUPABASE_SERVICE_ROLE_KEY");
  const iyzicoConfigured = env?.IYZICO_ENABLED === "true" && has("IYZICO_API_KEY") &&
    has("IYZICO_SECRET_KEY") && /^https:\/\//i.test(String(env?.IYZICO_BASE_URL || "")) &&
    supabaseAdminReady;
  const iyzicoProductionEndpoint = (() => {
    try { return new URL(String(env?.IYZICO_BASE_URL || "")).origin === "https://api.iyzipay.com"; }
    catch { return false; }
  })();
  const iyzicoReadyForLiveVerification = iyzicoConfigured && iyzicoProductionEndpoint;
  const imageAnalysisEnabled = env?.IMAGE_ANALYSIS_ENABLED === "true";
  const checks = [
    check("admin_rights","Yönetici ayrıcalıkları","Admin privileges","ready",
      "AlBiDu günlük kullanım kotası, uygulama görsel hız sınırı ve yöneticiye özel ham fotoğraf dosya boyutu sınırı uygulanmaz; tarayıcı güvenlik ve model başına referans sınırları ile dış sağlayıcı kotaları geçerlidir.",
      "AlBiDu daily usage quota, app image rate limit and owner raw photo file-size cap do not apply; browser safety, per-request model reference limits and external provider quotas still apply."),
    check("code_studio","Code Studio","Code Studio","ready",
      "HTML/CSS/JavaScript düzenleyicisi, güvenli önizleme, buluta kaydetme, canlı yayın, sürüm geçmişi ve geri yükleme kullanılabilir.",
      "HTML/CSS/JavaScript editor, isolated preview, cloud save, live publishing, version history and rollback are available."),
    check("ai_studio","AI Studio","AI Studio","ready",
      "Özel asistan profilleri oluşturulabilir. Kullanıcı onayıyla salt okunur araçlar ve kendi çalışma alanı bağlamı sohbetlerde kullanılabilir; bağımsız model eğitimi/barındırma ayrı bir özelliktir.",
      "Custom assistant profiles are available. With user approval, read-only tools and the user's own workspace context can be used in chat; independent model training/hosting is separate."),
    check("data_studio","Data Studio","Data Studio","ready",
      "CSV/JSON içe aktarma ve sütun, çizgi, pasta grafik araçları kullanılabilir.",
      "CSV/JSON import and bar, line and pie chart tools are available."),
    check("web_publishing","Canlı web yayınlama","Live web publishing","ready",
      "Code Studio projeleri Worker üzerinde herkese açık bağlantıyla yayınlanabilir; sürüm geçmişi, geri yükleme ve yayından kaldırma kullanılabilir. Yayınlar CSP sandbox ile izole edilir.",
      "Code Studio projects can be published at public Worker URLs with version history, rollback and unpublishing. Published pages are isolated by a CSP sandbox."),
    check("custom_domain","Özel alan adı","Custom domain","needs_configuration",
      "Özel alan adı için alan adının sahibi tarafından sağlanması ve Cloudflare DNS/Workers custom-domain yapılandırmasının yapılması gerekir.",
      "A custom domain requires a domain supplied by its owner and Cloudflare DNS/Workers custom-domain configuration."),
    check("image_analysis","Sohbette fotoğraf analizi","Chat photo analysis",imageAnalysisEnabled?"manual_check":"needs_configuration",
      imageAnalysisEnabled?"Gemma 4 Vision etkinleştirildi; OCR, farklı görsel türleri ve gerçek tarayıcı senaryoları üretimde doğrulanmalı.":"Gemma 4 Vision akışı hazır ancak beklenmedik model maliyetini önlemek için IMAGE_ANALYSIS_ENABLED varsayılan olarak kapalı.",
      imageAnalysisEnabled?"Gemma 4 Vision is enabled; OCR, different image types and real browser scenarios still require production validation.":"The Gemma 4 Vision flow is implemented but IMAGE_ANALYSIS_ENABLED remains off by default to prevent unexpected model charges."),
    check("image_analysis_model_license","Fotoğraf analiz modeli lisansı","Photo analysis model license","ready",
      "Google Gemma 4 modeli Apache 2.0 lisansıyla yayımlanır; ticari kullanım mümkündür. Üçüncü taraf model bildirimi THIRD_PARTY_NOTICES.md dosyasına eklendi.",
      "Google Gemma 4 is released under Apache 2.0, which permits commercial use. Third-party model attribution is included in THIRD_PARTY_NOTICES.md."),
    check("image_analysis_cost","Fotoğraf analiz sağlayıcı maliyeti","Photo analysis provider cost","manual_check",
      "Cloudflare Workers AI kullanımı ölçümlenir. Özellik yalnızca açıkça etkinleştirildiğinde çağrı yapar; ücretsiz günlük tahsis ve ücretli birim fiyatları izlenmelidir.",
      "Cloudflare Workers AI usage is metered. The feature makes calls only when explicitly enabled; free daily allocation and paid unit rates must be monitored."),
    check("ai_agents","Araç kullanan AI ajanları","Tool-using AI agents","manual_check",
      "Kullanıcı tarafından açılan salt okunur GitHub, Google Workspace, Slack, PubMed ve AlBiDu çalışma alanı araçları; bağlantı/izin denetimi, sınırlı araç çağrısı ve hesap bazlı veri izolasyonuyla eklendi. Gerçek kullanıcı senaryoları ve sağlayıcı bağlantıları ayrıca doğrulanmalı.",
      "User-enabled read-only GitHub, Google Workspace, Slack, PubMed and AlBiDu workspace tools are implemented with connection/permission checks, bounded calls and account-scoped isolation. Real user scenarios and provider connections still require validation."),
    check("custom_model_training","Özel yapay zekâ modeli eğitimi","Custom AI model training","not_implemented",
      "AI Studio mevcut modeli özel talimatlarla yöneten asistan profilleri oluşturur; bağımsız model eğitimi veya model barındırma yapmaz.",
      "AI Studio creates assistant profiles that guide the existing model; it does not independently train or host models."),
    check("pwa","Mobil ana ekrana kurulum","Installable mobile PWA","ready",
      "AlBiDu AI, destekleyen tarayıcılarda ana ekrana kurulabilir; çevrimdışı uygulama kabuğu kişisel verileri önbelleğe almaz.",
      "AlBiDu AI can be installed from supported browsers; its offline app shell does not cache personal data."),
    check("native_app_build","Yerel mobil uygulama derleme","Native mobile app builds","not_implemented",
      "Kurulabilir PWA hazır; imzalı Android APK, iOS IPA ve mağaza dağıtımı için yerel paketleme/sertifika altyapısı henüz tamamlanmadı.",
      "The installable PWA is ready; native Android APK, iOS IPA and store distribution still require native packaging and signing infrastructure."),
    check("ai","AI çalışma motoru","AI runtime",env?.AI?"ready":"needs_configuration",
      env?.AI?"Workers AI bağlantısı mevcut; sağlayıcı günlük kotası ayrıca uygulanır.":"Workers AI binding yapılandırılmamış.",
      env?.AI?"Workers AI binding is present; provider daily allocation still applies.":"Workers AI binding is not configured."),
    check("rag","RAG bilgi tabanı","RAG knowledge base",env?.RAG_ENABLED==="true"&&!!env?.AI&&!!env?.RAG_VECTORIZE?"manual_check":"needs_configuration",
      env?.RAG_ENABLED==="true"&&!!env?.AI&&!!env?.RAG_VECTORIZE?"RAG embedding, Vectorize ve özellik bayrağı mevcut; gerçek belge indeksleme, tenant izolasyonu ve kaynaklı cevap benchmark'ı ayrıca doğrulanmalı.":"RAG için RAG_ENABLED=true, Workers AI embedding ve RAG_VECTORIZE Vectorize bağlantısı gerekli.",
      env?.RAG_ENABLED==="true"&&!!env?.AI&&!!env?.RAG_VECTORIZE?"RAG embedding, Vectorize and feature flag are present; real document indexing, tenant isolation and grounded-answer benchmarks still require validation.":"RAG requires RAG_ENABLED=true, Workers AI embeddings and the RAG_VECTORIZE Vectorize binding."),
    check("images","Görsel üretimi","Image generation",env?.AI?"external_limit_unknown":"needs_configuration",
      "AlBiDu yönetici kotası sınırsızdır; Cloudflare model kotası ve modelin tek istekteki referans sınırları haricidir.",
      "AlBiDu admin quota is unlimited; Cloudflare model allocation and per-request reference limits remain external."),
    check("image_model_license","Görsel model ticari kullanım izni","Image model commercial-use clearance","manual_check",
      "FLUX.2 Klein 9B için Cloudflare/BFL tarafından AlBiDu gibi ticari SaaS kullanımına ilişkin yazılı izin doğrulanmadı. Ticari lansman ve ücretli görsel hizmeti öncesinde lisans teyidi alınmalı.",
      "Written clearance from Cloudflare/BFL for commercial SaaS use of FLUX.2 Klein 9B has not been verified. Confirm licensing before commercial launch or paid image services."),
    check("auth","Supabase Auth","Supabase Auth",supabaseAuthReady?"ready":"needs_configuration",
      supabaseAuthReady?"Auth URL ve publishable key yapılandırılmış.":"Supabase URL veya publishable key eksik.",
      supabaseAuthReady?"Auth URL and publishable key are configured.":"Supabase URL or publishable key is missing."),
    check("workspace","Bulut çalışma alanı","Cloud workspace",env?.DB?"ready":"needs_configuration",
      env?.DB?"D1 bulut kayıt alanı mevcut.":"Cloudflare D1 binding eksik.",
      env?.DB?"D1 cloud workspace binding is present.":"Cloudflare D1 binding is missing."),
    check("prime_schema","Prime veritabanı","Prime database schema",supabaseAdminReady?"manual_check":"needs_configuration",
      supabaseAdminReady?"Sunucu anahtarları mevcut; ancak anahtar varlığı migration ve RLS şemasının canlı veritabanında uygulandığını kanıtlamaz. Canlı şema doğrulaması gerekli.":"Supabase URL veya service-role anahtarı eksik.",
      supabaseAdminReady?"Server keys are present, but their presence does not prove production migrations and RLS schema are applied. Verify the live schema.":"Supabase URL or service-role key is missing."),
    check("payments","Prime ödeme sağlayıcısı","Prime payment provider",iyzicoReadyForLiveVerification?"manual_check":"needs_configuration",
      iyzicoReadyForLiveVerification?"Üretim uç noktası ve kimlik bilgileri yapılandırılmış; canlı ödeme ve webhook testi yapılmadan hazır kabul edilmez.":iyzicoConfigured?"Iyzico sandbox veya üretim dışı uç nokta kullanılıyor; canlı ödeme hazır değil.":"IYZICO_ENABLED=true, üretim API key/secret, https://api.iyzipay.com ve Supabase service-role ayarı gerekli.",
      iyzicoReadyForLiveVerification?"Production endpoint and credentials are configured; do not mark ready until a live payment and webhook test pass.":iyzicoConfigured?"Iyzico sandbox or a non-production endpoint is configured; live payments are not ready.":"IYZICO_ENABLED=true, production API key/secret, https://api.iyzipay.com and Supabase service-role configuration are required."),
    check("email_recovery","E-posta parola sıfırlama","Email password recovery",supabaseAuthReady?"external_dependency":"needs_configuration",
      "Supabase Auth hazır; e-posta teslimatı Supabase SMTP ayarlarına bağlıdır.",
      "Supabase Auth is ready; email delivery depends on Supabase SMTP settings."),
    check("sms_recovery","SMS parola sıfırlama","SMS password recovery","needs_configuration",
      "Telefon kurtarma akışı mevcut; Supabase Dashboard → Authentication → Providers → Phone bölümünde SMS sağlayıcısı ve kimlik bilgileri yapılandırılmalı.",
      "The phone recovery flow exists; configure an SMS provider and credentials in Supabase Dashboard → Authentication → Providers → Phone."),
    check("leaked_password_protection","Sızdırılmış parola koruması","Leaked password protection","manual_check",
      "Supabase Dashboard → Authentication → Security bölümünde Leaked password protection etkinleştirilmeli.",
      "Enable Leaked password protection in Supabase Dashboard → Authentication → Security."),
    check("turnstile","Turnstile CAPTCHA","Turnstile CAPTCHA","manual_check",
      "Supabase Auth CAPTCHA/Turnstile ayarı Dashboard üzerinden doğrulanmalıdır.",
      "Verify the Supabase Auth CAPTCHA/Turnstile setting in the Dashboard."),
    check("integration_crypto","Eklenti şifreleme","Integration encryption",encryptionReady&&integrationRateLimitReady?"ready":"needs_configuration",
      encryptionReady&&integrationRateLimitReady?"Token şifreleme anahtarı ve hız sınırı hazır.":"INTEGRATION_ENCRYPTION_KEY (32-byte base64) ve integration rate limiter gerekli.",
      encryptionReady&&integrationRateLimitReady?"Token encryption key and rate limiter are ready.":"INTEGRATION_ENCRYPTION_KEY (32-byte base64) and integration rate limiter are required."),
    ...oauthChecks,
    check("supabase_plugin","Supabase eklentisi","Supabase plugin",tokenStatus.status,tokenDetailTr,tokenDetailEn),
    check("cloudflare_plugin","Cloudflare eklentisi","Cloudflare plugin",tokenStatus.status,tokenDetailTr,tokenDetailEn),
    check("pubmed","PubMed","PubMed","ready","Açık erişimli kaynak bağlantısı kullanılabilir.","Open-access source connector is available."),
    check("firecrawl","Firecrawl","Firecrawl","security_disabled","SSRF ve hedef doğrulama korumaları tamamlanana kadar kapalı.","Disabled until SSRF and destination validation safeguards are complete."),
    check("mcp","MCP sunucuları","MCP servers","security_disabled","Güvenli hedef/egress doğrulaması tamamlanana kadar kapalı.","Disabled until secure destination and egress validation is complete."),
    check("automation","Otomasyon eklentileri","Automation plugins","not_implemented","Genel otomasyon sağlayıcıları henüz entegre edilmedi.","General automation providers have not been integrated.")
  ];
  return {checks,checkedAt:new Date().toISOString()};
}
