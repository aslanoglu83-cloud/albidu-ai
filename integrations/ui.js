(() => {
  "use strict";

  const providers = [
    { id: "google-workspace", name: "Google Workspace", detail: "Gmail, Drive ve Takvim için salt okunur erişim.", group: "Üretkenlik", oauth: true },
    { id: "github", name: "GitHub", detail: "İlk aşamada herkese açık depolar ve Actions verileri. Özel depolar için ayrıca salt okunur GitHub App kurulumu gerekir.", group: "Geliştirme", oauth: true },
    { id: "slack", name: "Slack", detail: "Çalışma alanı, kanal listesi ve yetkili kanal geçmişi.", group: "İletişim", oauth: true },
    { id: "supabase", name: "Supabase", detail: "Proje bilgileri. SQL ve veritabanı yazma işlemleri kapalı.", group: "Geliştirme" },
    { id: "cloudflare", name: "Cloudflare", detail: "Hesap ve Worker envanteri. Dağıtım ve DNS yazma kapalı.", group: "Geliştirme" },
    { id: "firecrawl", name: "Firecrawl", detail: "Web sayfası çıkarımı; sunucu tarafında API anahtarı gerekir.", group: "Araştırma" },
    { id: "dropbox", name: "Dropbox", detail: "Dosya ve klasör meta verileri.", group: "Dosyalar" },
    { id: "pubmed", name: "PubMed", detail: "NCBI üzerinden herkese açık biyomedikal literatür araması.", group: "Araştırma", public: true },
    { id: "automation", name: "n8n · Make · Zapier", detail: "İş akışı otomasyon sağlayıcıları.", group: "Otomasyon" },
    { id: "mcp-servers", name: "Özel MCP sunucuları", detail: "İzin, ağ hedefi ve araç şeması denetimli MCP bağlantıları.", group: "Geliştirici araçları" },
    { id: "skill-packages", name: "Skill paketleri", detail: "Dış Skill talimatlarını denetlenmiş AlBiDu iş akışlarına dönüştürme.", group: "Geliştirici araçları" }
  ];

  const $ = selector => document.querySelector(selector);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  async function api(action, extra = {}) {
    if (!window.supabase || !supabaseClient || !currentUser) {
      throw new Error("Eklentileri kullanmak için önce AlBiDu AI hesabına giriş yapmalısın.");
    }
    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error("Oturum doğrulanamadı. Yeniden giriş yap.");
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + data.session.access_token
      },
      body: JSON.stringify({ action, ...extra })
    });
    let payload = {};
    try { payload = await response.json(); } catch {}
    if (!response.ok || payload.success === false) {
      throw new Error(payload.error || "Entegrasyon isteği tamamlanamadı.");
    }
    return payload;
  }

  function addStyles() {
    if ($("#integrationUiStyles")) return;
    const style = make("style");
    style.id = "integrationUiStyles";
    style.textContent = `
      .integration-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
      .integration-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}
      .integration-card{min-width:0;padding:13px;border:1px solid var(--line);border-radius:13px;background:var(--panel)}
      .integration-card-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .integration-card strong{font-size:13px}
      .integration-card p{font-size:12px;margin:8px 0 12px}
      .integration-status{font-size:10px;color:var(--muted);border:1px solid var(--line);border-radius:20px;padding:4px 7px;white-space:nowrap}
      .integration-status.connected{color:#7fe0b1;border-color:#32785e}
      .integration-card button,.integration-connection button{border:1px solid var(--line);border-radius:9px;background:var(--panel2);padding:8px 10px;color:var(--text);font-size:12px}
      .integration-card button:disabled{opacity:.5;cursor:not-allowed}
      .integration-connections{display:grid;gap:8px;margin:12px 0}
      .integration-connection{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px;border:1px solid var(--line);border-radius:11px;background:var(--panel)}
      .integration-connection small{display:block;color:var(--muted);font-size:11px;margin-top:4px;overflow-wrap:anywhere}
      .integration-note{padding:12px;border:1px solid var(--line);border-radius:11px;background:var(--panel);color:var(--muted);font-size:11px;line-height:1.6;margin:12px 0}
      .integration-alert{padding:10px 12px;border:1px solid #5270a0;border-radius:10px;background:#132747;color:var(--text);font-size:12px;margin:12px 0}
      @media(max-width:520px){.integration-grid{grid-template-columns:1fr}.integration-connection{align-items:flex-start;flex-direction:column}}
    `;
    document.head.appendChild(style);
  }

  function renderConnection(connection, container) {
    const item = make("div", "integration-connection");
    const copy = make("div");
    copy.append(make("strong", "", connection.display_name || connection.provider_id));
    copy.append(make("small", "", "Durum: " + (connection.status === "connected" ? "Bağlı" : "İptal edildi · temizlik bekliyor")));
    const actions = make("div");
    const disconnect = make("button", "", connection.status === "connected" ? "Bağlantıyı kaldır" : "Temizliği tamamla");
    disconnect.type = "button";
    disconnect.addEventListener("click", async () => {
      if (!confirm("Bu AlBiDu bağlantısını kaldırmak ve saklanan erişim belirtecini silmek istiyor musun?")) return;
      disconnect.disabled = true;
      try {
        const result = await api("integrations.connections.disconnect", { connectionId: connection.id });
        setStatus(result.providerRevocation === "confirmed"
          ? connection.display_name + " bağlantısı kaldırıldı; sağlayıcı erişimi de iptal edildi."
          : connection.display_name + " AlBiDu'dan kaldırıldı. Sağlayıcı tarafındaki erişim iptali doğrulanamadı; sağlayıcı hesabının güvenlik ayarlarını da kontrol et.");
        await renderIntegrationWorkspace();
      } catch (error) {
        disconnect.disabled = false;
        setStatus(error.message);
      }
    });
    actions.append(disconnect);
    item.append(copy, actions);
    container.append(item);
  }

  async function renderIntegrationWorkspace() {
    addStyles();
    const panel = $("#workspacePanel");
    if (!panel) return;
    panel.classList.remove("hidden", "admin-mode");
    panel.classList.add("active");
    $("#panelToggle").textContent = "Yan paneli gizle";
    panel.replaceChildren();
    const heading = make("div", "integration-head");
    heading.append(make("h3", "", "Eklentiler ve bağlantılar"));
    const refresh = make("button", "", "Yenile");
    refresh.type = "button";
    refresh.addEventListener("click", renderIntegrationWorkspace);
    heading.append(refresh);
    panel.append(heading);
    panel.append(make("p", "", "AlBiDu AI'yi kullandığın servislerle güvenli şekilde birleştir. Her bağlantı yalnızca senin açık onayınla kurulur."));
    const alert = new URLSearchParams(location.search);
    const outcome = alert.get("integration");
    if (outcome) {
      const message = outcome === "connected"
        ? (alert.get("provider") || "Servis") + " bağlantısı tamamlandı. Bağlantı durumunu sunucudan doğruluyoruz."
        : "Hesap bağlantısı tamamlanamadı. Güvenlik nedeniyle ayrıntılı yetkilendirme verileri gösterilmedi.";
      panel.append(make("div", "integration-alert", message));
      history.replaceState({}, "", location.pathname + location.hash);
    }

    const connectionSection = make("section");
    connectionSection.append(make("h4", "", "Bağlı hesaplar"));
    const connectionList = make("div", "integration-connections");
    connectionSection.append(connectionList);
    panel.append(connectionSection);

    const catalogSection = make("section");
    catalogSection.append(make("h4", "", "Servis kataloğu"));
    const grid = make("div", "integration-grid");
    catalogSection.append(grid);
    panel.append(catalogSection);

    panel.append(make("div", "integration-note",
      "Güvenlik: erişim belirteçleri tarayıcıya veya sohbet geçmişine gönderilmez; sunucuda şifreli saklanır. İlk aşamada Google, GitHub ve Slack için salt okunur izinler istenir. Dosya paylaşma, mesaj gönderme, kod yazma, dağıtım, DNS ve veritabanı değişiklikleri varsayılan olarak kapalıdır."));

    try {
      const [catalogResult, connectionResult] = await Promise.all([
        api("integrations.catalog"),
        api("integrations.connections.list")
      ]);
      const connections = Array.isArray(connectionResult.connections) ? connectionResult.connections : [];
      const visibleConnections = connections.filter(item => item.status === "connected" || item.status === "revoked");
      if (!visibleConnections.length) connectionList.append(make("div", "workspace-empty", "Henüz bağlı hesap yok."));
      visibleConnections.forEach(connection => renderConnection(connection, connectionList));

      const byProvider = new Map();
      connections.forEach(item => {
        if (item.status === "connected" && !byProvider.has(item.provider_id)) {
          byProvider.set(item.provider_id, item);
        }
      });
      providers.forEach(provider => {
        const card = make("article", "integration-card");
        const top = make("div", "integration-card-top");
        top.append(make("strong", "", provider.name));
        const connected = byProvider.get(provider.id)?.status === "connected";
        const status = provider.public ? "Açık erişim" : connected ? "Bağlı" : provider.oauth ? "OAuth bağlantısı" : "Hazırlanıyor";
        top.append(make("span", "integration-status" + (connected ? " connected" : ""), status));
        card.append(top);
        card.append(make("p", "", provider.detail));
        const button = make("button", "", provider.public ? "Kullanılabilir" : connected ? "Bağlandı" : provider.oauth ? "Hesabı bağla" : "Yakında");
        button.type = "button";
        button.disabled = provider.public || connected || !provider.oauth;
        if (provider.oauth && !connected) {
          button.addEventListener("click", async () => {
            const approved = confirm(
              provider.name + " hesabını AlBiDu AI'ye bağlamak için sağlayıcının izin ekranına yönlendirileceksin. İlk aşamada yalnızca listelenen salt okunur erişimler istenir. Devam edilsin mi?"
            );
            if (!approved) return;
            button.disabled = true;
            button.textContent = "Güvenli bağlantı başlatılıyor…";
            try {
              const result = await api("integrations.oauth.start", { providerId: provider.id });
              if (!result.authorizationUrl || !result.authorizationUrl.startsWith("https://")) {
                throw new Error("Sağlayıcının güvenli yetkilendirme adresi doğrulanamadı.");
              }
              location.assign(result.authorizationUrl);
            } catch (error) {
              button.disabled = false;
              button.textContent = "Hesabı bağla";
              setStatus(error.message);
            }
          });
        }
        card.append(button);
        grid.append(card);
      });
    } catch (error) {
      connectionList.append(make("div", "workspace-empty", error.message));
      providers.forEach(provider => {
        const card = make("article", "integration-card");
        card.append(make("strong", "", provider.name));
        card.append(make("p", "", provider.detail));
        card.append(make("span", "integration-status", provider.public ? "Açık erişim" : "Sunucu doğrulaması gerekli"));
        grid.append(card);
      });
    }
  }

  function install() {
    const nav = document.querySelector('[data-section="Eklentiler"]');
    if (nav) nav.addEventListener("click", event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      renderIntegrationWorkspace();
      $("#sidebar")?.classList.remove("open");
      document.querySelectorAll("[data-section]").forEach(item => item.classList.toggle("active", item === nav));
    }, true);
    const plusPlugin = document.querySelector('[data-action="plugins"]');
    if (plusPlugin) plusPlugin.addEventListener("click", event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      $("#plusMenu")?.classList.remove("open");
      renderIntegrationWorkspace();
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true });
  else install();
})();
