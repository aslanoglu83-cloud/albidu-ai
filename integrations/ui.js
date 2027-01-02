(() => {
  "use strict";

  const providers = [
    { id: "google-workspace", name: "Google Workspace", detail: "Gmail, Drive ve Takvim için salt okunur erişim.", group: "Üretkenlik", oauth: true },
    { id: "github", name: "GitHub", detail: "İlk aşamada herkese açık depolar ve Actions verileri. Özel depolar için ayrıca salt okunur GitHub App kurulumu gerekir.", group: "Geliştirme", oauth: true },
    { id: "slack", name: "Slack", detail: "Çalışma alanı kimliği, herkese açık kanal listesi ve yetkili kanal geçmişi; mesaj gönderme kapalı.", group: "İletişim", oauth: true },
    { id: "supabase", name: "Supabase", detail: "Yalnızca proje metaverisi. SQL ve veritabanı yazma işlemleri kapalı.", group: "Geliştirme", tokenAuth: true, statusLabel: "API anahtarıyla güvenli bağlantı", actionLabel: "API anahtarıyla bağla" },
    { id: "cloudflare", name: "Cloudflare", detail: "Hesap ve Worker envanteri. Dağıtım ve DNS yazma kapalı.", group: "Geliştirme", tokenAuth: true, statusLabel: "API token ile güvenli bağlantı", actionLabel: "API token ile bağla" },
    { id: "firecrawl", name: "Firecrawl", detail: "Devre dışı: SSRF, DNS ve yönlendirme güvenlik kontrolleri tamamlanana kadar sayfa çıkarımı yapılmaz.", group: "Araştırma", statusLabel: "Güvenlik incelemesi", actionLabel: "Güvenlik nedeniyle kapalı" },
    { id: "dropbox", name: "Dropbox", detail: "Hesap ve dosya/klasör metaverisi; dosya içeriği okuma, yükleme ve paylaşım kapalı.", group: "Dosyalar", oauth: true, statusLabel: "OAuth yapılandırması bekleniyor", actionLabel: "Dropbox hesabını bağla" },
    { id: "pubmed", name: "PubMed", detail: "NCBI üzerinden herkese açık biyomedikal literatür araması.", group: "Araştırma", public: true },
    { id: "automation", name: "n8n · Make · Zapier", detail: "Hazırlanıyor: n8n, Make ve Zapier iş akışı çalıştırma henüz sunulmuyor.", group: "Otomasyon", statusLabel: "Geliştirme aşamasında", actionLabel: "Hazırlanıyor" },
    { id: "mcp-servers", name: "Özel MCP sunucuları", detail: "Yalnızca yönetici onaylı bağlantı kaydı; dış ağ çağrıları ve araç çalıştırma kapalı.", group: "Geliştirici araçları", statusLabel: "Yönetici onayı ve güvenlik incelemesi bekliyor", actionLabel: "Onay bekliyor" },
    { id: "skill-packages", name: "Skill paketleri", detail: "Skill keşfi ve inceleme metaverisi; dış talimatlar yürütülmez.", group: "Geliştirici araçları", statusLabel: "Keşif altyapısı geliştiriliyor", actionLabel: "Hazırlanıyor" }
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

  // Expose a narrowly scoped, read-only GitHub bridge for chat requests.
  // All provider calls still pass through the authenticated Worker gateway.
  window.albiduReadGitHubFileForChat = async function (promptText) {
    const prompt = String(promptText || "");
    const pathMatch = prompt.match(/(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.(?:mjs|cjs|js|ts|tsx|jsx|json|md|yml|yaml|html|css|sql|py|go|rs)\b/i);
    if (!pathMatch) return null;
    const filePath = pathMatch[0].replace(/^\/+|\/+$/g, "");
    if (filePath.split("/").some(part => !part || part === "." || part === "..")) {
      throw new Error("GitHub dosya yolu güvenlik kontrolünden geçemedi.");
    }

    const connectionResult = await api("integrations.connections.list");
    const connections = Array.isArray(connectionResult.connections) ? connectionResult.connections : [];
    const connection = connections.find(item =>
      item.provider_id === "github" && item.status === "connected"
    );
    if (!connection) throw new Error("Bağlı bir GitHub hesabı bulunamadı. Önce Eklentiler bölümünden GitHub'ı bağlayın.");

    const repoResult = await api("integrations.invoke", {
      connectionId: connection.id,
      providerId: "github",
      toolName: "list_public_repositories",
      input: { limit: 100 }
    });
    const repositories = Array.isArray(repoResult.result) ? repoResult.result : [];
    const explicitRepo = prompt.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i)?.[1] || prompt.match(/(?:repo|depo)\s*[:=]\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i)?.[1];
    let repository = explicitRepo
      ? repositories.find(item => String(item.full_name || "").toLowerCase() === explicitRepo.toLowerCase())
      : repositories.length === 1 ? repositories[0] : null;
    if (!repository && !explicitRepo && repositories.length > 1) {
      const mentioned = repositories.filter(item =>
        prompt.toLowerCase().includes(String(item.name || "").toLowerCase()) &&
        String(item.name || "").length > 1
      );
      if (mentioned.length === 1) repository = mentioned[0];
    }
    if (!repository?.owner?.login || !repository?.name) {
      throw new Error(repositories.length > 1
        ? "Birden fazla GitHub deponuz var. İstekte depo adını owner/repo biçiminde belirtin."
        : "İstenen dosyanın bulunduğu herkese açık GitHub deposu belirlenemedi.");
    }

    const fileResult = await api("integrations.invoke", {
      connectionId: connection.id,
      providerId: "github",
      toolName: "get_repository_file",
      input: {
        owner: repository.owner.login,
        repo: repository.name,
        path: filePath,
        ...(repository.default_branch ? { ref: repository.default_branch } : {})
      }
    });
    const file = fileResult.result || {};
    if (file.type && file.type !== "file") throw new Error("GitHub yolu bir dosyaya işaret etmiyor.");
    if (file.encoding !== "base64" || typeof file.content !== "string") {
      throw new Error("GitHub dosyası metin olarak okunamadı; desteklenmeyen içerik biçimi.");
    }
    const binary = atob(file.content.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    if (bytes.byteLength > 262144) throw new Error("GitHub dosyası 256 KB sınırını aşıyor.");
    const content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return {
      repository: repository.full_name || repository.owner.login + "/" + repository.name,
      path: filePath,
      content,
      truncated: content.length > 64000
    };
  };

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
      .integration-filter-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(160px,220px);gap:8px;margin:12px 0}
      .integration-search,.integration-category{min-width:0;width:100%;padding:10px 11px;border:1px solid var(--line);border-radius:9px;background:var(--panel2);color:var(--text)}
      .integration-catalog-count{display:block;color:var(--muted);font-size:11px;margin:0 0 8px}
      .integration-card[hidden]{display:none!important}
      .integration-no-results{grid-column:1/-1}
      .integration-connection{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px;border:1px solid var(--line);border-radius:11px;background:var(--panel)}
      .integration-connection small{display:block;color:var(--muted);font-size:11px;margin-top:4px;overflow-wrap:anywhere}
      .integration-note{padding:12px;border:1px solid var(--line);border-radius:11px;background:var(--panel);color:var(--muted);font-size:11px;line-height:1.6;margin:12px 0}
      .mcp-permissions{display:grid;gap:8px;margin:10px 0}
      .mcp-manifest{border:1px solid var(--line);border-radius:11px;padding:11px;background:var(--panel)}
      .mcp-tool-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--line)}
      .mcp-tool-row:first-of-type{margin-top:8px}
      .mcp-tool-copy{min-width:0}
      .mcp-tool-copy small{display:block;color:var(--muted);font-size:11px;line-height:1.45;margin-top:3px}
      .mcp-tool-row input{width:18px;height:18px;accent-color:var(--accent);flex:0 0 auto}
      .integration-alert{padding:10px 12px;border:1px solid #5270a0;border-radius:10px;background:#132747;color:var(--text);font-size:12px;margin:12px 0}
      .mcp-admin-review{display:grid;gap:10px;margin:14px 0;padding:13px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}
      .mcp-admin-review textarea{width:100%;min-height:150px;resize:vertical;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--panel2);color:var(--text);font:12px/1.5 ui-monospace,monospace}
      .mcp-admin-tools{display:grid;gap:7px}
      .mcp-admin-tools label{display:flex;gap:8px;align-items:flex-start;font-size:12px}
      .mcp-admin-actions{display:flex;gap:8px;flex-wrap:wrap}
      .mcp-admin-actions button{border:1px solid var(--line);border-radius:9px;background:var(--panel2);padding:8px 10px;color:var(--text);font-size:12px}
      @media(max-width:520px){.integration-grid{grid-template-columns:1fr}.integration-connection{align-items:flex-start;flex-direction:column}}
    `;
    document.head.appendChild(style);
  }

  function renderConnection(connection, container) {
    const item = make("div", "integration-connection");
    const copy = make("div");
    const isMcp = connection.provider_id === "custom-mcp";
    copy.append(make("strong", "", connection.display_name || connection.provider_id));
    const statusText = connection.status === "connected"
      ? "Bağlı"
      : connection.status === "pending" && isMcp
        ? "Kayıtlı · ağ güvenliği doğrulaması bekliyor; araç çağrıları kapalı"
        : connection.status === "revoked"
          ? "İptal edildi · temizlik bekliyor"
          : "Bağlantı etkin değil";
    copy.append(make("small", "", "Durum: " + statusText));
    const actions = make("div");
    const disconnect = make("button", "", connection.status === "connected" ? "Bağlantıyı kaldır" : connection.status === "revoked" ? "Temizliği tamamla" : "Kaydı kaldır");
    disconnect.type = "button";
    disconnect.addEventListener("click", async () => {
      const prompt = isMcp
        ? "Bu MCP bağlantı kaydını AlBiDu hesabından kaldırmak istiyor musun?"
        : "Bu AlBiDu bağlantısını kaldırmak ve saklanan erişim belirtecini silmek istiyor musun?";
      if (!confirm(prompt)) return;
      disconnect.disabled = true;
      try {
        const result = await api("integrations.connections.disconnect", { connectionId: connection.id });
        setStatus(result.providerRevocation === "confirmed"
          ? connection.display_name + " bağlantısı kaldırıldı; sağlayıcı erişimi de iptal edildi."
          : isMcp
            ? connection.display_name + " bağlantı kaydı AlBiDu'dan kaldırıldı."
            : connection.display_name + " AlBiDu'dan kaldırıldı. Sağlayıcı tarafındaki erişim iptali doğrulanamadı; sağlayıcı hesabının güvenlik ayarlarını da kontrol et.");
        await renderIntegrationWorkspace();
      } catch (error) {
        disconnect.disabled = false;
        setStatus(error.message);
      }
    });
    if (connection.provider_id === "github" && connection.status === "connected") {
      const listPublicRepos = make("button", "", "Herkese açık depoları görüntüle");
      listPublicRepos.type = "button";
      listPublicRepos.addEventListener("click", async () => {
        listPublicRepos.disabled = true;
        try {
          const result = await api("integrations.invoke", {
            connectionId: connection.id,
            providerId: "github",
            toolName: "list_public_repositories",
            input: { limit: 20 }
          });
          const repositories = Array.isArray(result.result) ? result.result : [];
          const previous = copy.querySelector(".integration-repo-list");
          if (previous) previous.remove();
          const list = make("div", "integration-repo-list");
          if (!repositories.length) {
            list.append(make("small", "", "Herkese açık depo bulunamadı."));
          } else {
            repositories.forEach(repository => {
              const owner = String(repository.owner?.login || "");
              const repoName = String(repository.name || "");
              const name = typeof repository.full_name === "string"
                ? repository.full_name
                : (owner && repoName ? owner + "/" + repoName : "İsimsiz depo");
              const stars = Number.isFinite(repository.stargazers_count) ? repository.stargazers_count : 0;
              const row = make("div", "integration-github-repository");
              row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid var(--line)";
              row.append(make("small", "", name + " · " + stars + " yıldız"));
              const browse = make("button", "", "Dosyaları görüntüle");
              browse.type = "button";
              browse.addEventListener("click", async () => {
                browse.disabled = true;
                try {
                  const result = await api("integrations.invoke", {
                    connectionId: connection.id, providerId: "github",
                    toolName: "list_repository_contents", input: { owner, repo: repoName, path: "" }
                  });
                  const entries = Array.isArray(result.result) ? result.result : [];
                  let explorer = row.querySelector(".integration-github-browser");
                  if (explorer) explorer.remove();
                  explorer = make("div", "integration-github-browser");
                  explorer.style.cssText = "flex-basis:100%;padding:8px;background:var(--panel2);border-radius:8px;max-height:320px;overflow:auto";
                  const breadcrumb = make("small", "", name + " /");
                  explorer.append(breadcrumb);
                  const renderDirectory = async (path) => {
                    breadcrumb.textContent = name + (path ? " / " + path : " /");
                    const response = await api("integrations.invoke", {
                      connectionId: connection.id, providerId: "github",
                      toolName: "list_repository_contents", input: { owner, repo: repoName, path }
                    });
                    const items = Array.isArray(response.result) ? response.result : [];
                    const body = explorer.querySelector(".integration-github-entries") || make("div", "integration-github-entries");
                    body.replaceChildren();
                    explorer.append(body);
                    if (path) {
                      const up = make("button", "", "← Üst klasör");
                      up.type = "button";
                      up.addEventListener("click", () => renderDirectory(path.split("/").slice(0, -1).join("/")).catch(error => setStatus(error.message)));
                      body.append(up);
                    }
                    if (!items.length) body.append(make("small", "", "Bu klasör boş."));
                    items.forEach(item => {
                      if (!item || typeof item.name !== "string" || typeof item.path !== "string") return;
                      const entry = make("button", "", (item.type === "dir" ? "📁 " : "📄 ") + item.name);
                      entry.type = "button";
                      entry.style.cssText = "display:block;width:100%;text-align:left;margin-top:5px;white-space:normal";
                      entry.addEventListener("click", async () => {
                        entry.disabled = true;
                        try {
                          if (item.type === "dir") {
                            await renderDirectory(item.path);
                          } else if (item.type === "file") {
                            const fileResult = await api("integrations.invoke", {
                              connectionId: connection.id, providerId: "github",
                              toolName: "get_repository_file", input: { owner, repo: repoName, path: item.path }
                            });
                            const file = fileResult.result || {};
                            if (file.encoding !== "base64" || typeof file.content !== "string") throw new Error("Bu dosya metin olarak görüntülenemiyor veya GitHub yanıtı desteklenmiyor.");
                            const binary = atob(file.content.replace(/\\s/g, ""));
                            const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
                            if (bytes.byteLength > 262144) throw new Error("Dosya 256 KB görüntüleme sınırını aşıyor.");
                            const content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
                            const viewer = make("pre", "integration-github-file-viewer");
                            viewer.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto;font-size:11px";
                            viewer.textContent = content;
                            const previous = explorer.querySelector(".integration-github-file-viewer");
                            if (previous) previous.remove();
                            explorer.append(make("small", "", "Dosya: " + item.path), viewer);
                          }
                        } catch (error) { setStatus(error.message); }
                        finally { entry.disabled = false; }
                      });
                      body.append(entry);
                    });
                  };
                  row.append(explorer);
                  await renderDirectory("");
                } catch (error) { setStatus("GitHub klasörü okunamadı: " + error.message); }
                finally { browse.disabled = false; }
              });
              row.append(browse);
              list.append(row);
            });
          }
          copy.append(list);
          setStatus(repositories.length + " herkese açık GitHub deposu listelendi.");
        } catch (error) {
          setStatus(error.message);
        } finally {
          listPublicRepos.disabled = false;
        }
      });
      actions.append(listPublicRepos);
    }
    if (connection.provider_id === "slack" && connection.status === "connected") {
      const listChannels = make("button", "", "Herkese açık kanalları listele");
      listChannels.type = "button";
      listChannels.addEventListener("click", async () => {
        listChannels.disabled = true;
        try {
          const result = await api("integrations.invoke", {
            connectionId: connection.id, providerId: "slack",
            toolName: "list_channels", input: { limit: 100 }
          });
          const channels = Array.isArray(result.result?.channels) ? result.result.channels : [];
          const previous = copy.querySelector(".integration-slack-channels");
          if (previous) previous.remove();
          const list = make("div", "integration-slack-channels");
          if (!channels.length) list.append(make("small", "", "Erişilebilir herkese açık kanal bulunamadı."));
          channels.forEach(channel => {
            if (!channel || typeof channel.id !== "string" || typeof channel.name !== "string") return;
            const row = make("div", "integration-slack-channel");
            row.append(make("small", "", "#" + channel.name));
            const history = make("button", "", "Son mesajları göster");
            history.type = "button";
            history.addEventListener("click", async () => {
              history.disabled = true;
              try {
                const historyResult = await api("integrations.invoke", {
                  connectionId: connection.id, providerId: "slack",
                  toolName: "read_channel_history",
                  input: { channelId: channel.id, limit: 20 }
                });
                const messages = Array.isArray(historyResult.result?.messages) ? historyResult.result.messages : [];
                const oldHistory = row.querySelector(".integration-slack-history");
                if (oldHistory) oldHistory.remove();
                const historyList = make("div", "integration-slack-history");
                if (!messages.length) historyList.append(make("small", "", "Görüntülenebilir mesaj bulunamadı."));
                messages.forEach(message => {
                  const text = typeof message.text === "string" ? message.text.slice(0, 500) : "[Metin içermeyen mesaj]";
                  historyList.append(make("small", "", text));
                });
                row.append(historyList);
                setStatus("#" + channel.name + " kanalının " + messages.length + " mesajı listelendi.");
              } catch (error) { setStatus(error.message); }
              finally { history.disabled = false; }
            });
            row.append(history);
            list.append(row);
          });
          copy.append(list);
          setStatus(channels.length + " herkese açık Slack kanalı listelendi.");
        } catch (error) { setStatus(error.message); }
        finally { listChannels.disabled = false; }
      });
      actions.append(listChannels);
    }
    if (connection.provider_id === "dropbox" && connection.status === "connected") {
      const listFiles = make("button", "", "Klasör metaverisini listele");
      listFiles.type = "button";
      listFiles.addEventListener("click", async () => {
        listFiles.disabled = true;
        try {
          const result = await api("integrations.invoke", {
            connectionId: connection.id, providerId: "dropbox",
            toolName: "list_folder", input: { path: "", limit: 100 }
          });
          const entries = Array.isArray(result.result?.entries) ? result.result.entries : [];
          const previous = copy.querySelector(".integration-dropbox-list");
          if (previous) previous.remove();
          const list = make("div", "integration-dropbox-list");
          if (!entries.length) list.append(make("small", "", "Kök klasörde öğe bulunamadı."));
          entries.forEach(entry => {
            const name = typeof entry.name === "string" ? entry.name : "İsimsiz öğe";
            const kind = entry[".tag"] === "folder" ? "Klasör" : "Dosya";
            list.append(make("small", "", kind + " · " + name));
          });
          copy.append(list);
          setStatus(entries.length + " Dropbox öğesinin metaverisi listelendi. Dosya içerikleri okunmadı.");
        } catch (error) { setStatus(error.message); }
        finally { listFiles.disabled = false; }
      });
      actions.append(listFiles);
    }
    actions.append(disconnect);
    item.append(copy, actions);
    container.append(item);
  }

  async function renderMcpConnectionRegistration(container) {
    const section = make("section", "mcp-admin-review");
    section.append(make("h4", "", "Özel MCP sunucusu ekle"));
    section.append(make("p", "", "Yalnızca AlBiDu yöneticisi tarafından önceden incelenip onaylanmış sunucular seçilebilir. Burada yalnızca bağlantı kaydı oluşturulur; harici sunucuya ağ isteği gönderilmez ve araç çağrıları etkinleştirilmez."));
    const message = make("div", "workspace-empty", "Onaylı MCP sunucuları yükleniyor…");
    section.append(message);
    container.append(section);
    try {
      const result = await api("integrations.mcp.manifests.list");
      const manifests = Array.isArray(result.manifests) ? result.manifests : [];
      if (!manifests.length) {
        message.textContent = "Henüz eklenebilecek yönetici onaylı MCP sunucusu yok.";
        return;
      }
      message.textContent = "Bir sunucu seçerek hesabına beklemede olan bir bağlantı kaydı ekleyebilirsin.";
      const select = make("select");
      select.setAttribute("aria-label", "Onaylı MCP sunucusu");
      const placeholder = make("option", "", "MCP sunucusu seç");
      placeholder.value = "";
      select.append(placeholder);
      manifests.forEach(manifest => {
        const option = make("option", "", manifest.display_name || manifest.manifest_id);
        option.value = manifest.manifest_id;
        select.append(option);
      });
      const add = make("button", "", "Sunucuyu hesabıma ekle");
      add.type = "button";
      add.disabled = true;
      select.addEventListener("change", () => { add.disabled = !select.value; });
      add.addEventListener("click", async () => {
        if (!select.value) return;
        const chosen = manifests.find(item => item.manifest_id === select.value);
        if (!chosen || !confirm(
          (chosen.display_name || chosen.manifest_id) +
          " sunucusunu hesabına eklemek istiyor musun? Bu işlem yalnızca beklemede bağlantı kaydı oluşturur; sunucuya bağlanmaz ve araçlarına izin vermez."
        )) return;
        add.disabled = true;
        select.disabled = true;
        try {
          const created = await api("integrations.mcp.connections.create", { manifestId: select.value });
          message.textContent = created.message || "MCP bağlantı kaydı oluşturuldu; araç çağrıları güvenlik doğrulaması tamamlanana kadar kapalı.";
          setStatus("MCP sunucusu hesabına beklemede olarak eklendi.");
          await renderIntegrationWorkspace();
        } catch (error) {
          message.textContent = error.message;
          add.disabled = false;
          select.disabled = false;
        }
      });
      section.append(select, add);
    } catch (error) {
      message.textContent = "Onaylı MCP sunucuları yüklenemedi: " + error.message;
    }
  }

  async function renderMcpPermissions(connection, container) {
    const section = make("section", "integration-manifest");
    section.append(make("h4", "", "MCP araç izinleri · " + (connection.display_name || "Özel MCP")));
    section.append(make("p", "", "Her araç için ayrı izin verilir. İzni kaldırdığında sonraki çağrılar reddedilir."));
    const list = make("div", "mcp-permissions");
    section.append(list);
    container.append(section);
    try {
      const [manifestResult, grantResult] = await Promise.all([
        api("integrations.mcp.manifests.list"),
        api("integrations.mcp.grants.list", { connectionId: connection.id })
      ]);
      const manifests = Array.isArray(manifestResult.manifests) ? manifestResult.manifests : [];
      const grants = Array.isArray(grantResult.grants) ? grantResult.grants : [];
      if (!manifests.length) {
        list.append(make("div", "workspace-empty", "Yönetici tarafından henüz onaylanmış MCP sunucusu yok."));
      }
      manifests.forEach(manifest => {
        const card = make("article", "mcp-manifest");
        card.append(make("strong", "", manifest.display_name || manifest.manifest_id));
        const tools = Array.isArray(manifest.approved_tools) ? manifest.approved_tools : [];
        tools.forEach(entry => {
          const tool = typeof entry === "string" ? { name: entry, description: "" } : entry;
          if (!tool || typeof tool.name !== "string") return;
          const row = make("label", "mcp-tool-row");
          const copy = make("span", "mcp-tool-copy");
          copy.append(make("strong", "", tool.name));
          if (tool.description) copy.append(make("small", "", tool.description));
          const toggle = make("input");
          toggle.type = "checkbox";
          toggle.checked = grants.some(item =>
            item.manifest_id === manifest.manifest_id &&
            item.tool_name === tool.name &&
            item.status === "granted"
          );
          toggle.setAttribute("aria-label", tool.name + " MCP izni");
          toggle.addEventListener("change", async () => {
            const enable = toggle.checked;
            if (enable && !confirm(
              tool.name + " aracına bu bağlantı üzerinden erişim izni veriyorsun. Araç, tanımlı giriş şeması kapsamında harici MCP sunucusuna veri gönderebilir. Onaylıyor musun?"
            )) {
              toggle.checked = false;
              return;
            }
            toggle.disabled = true;
            try {
              await api("integrations.mcp.grants.update", {
                connectionId: connection.id,
                manifestId: manifest.manifest_id,
                toolName: tool.name,
                grant: enable,
                confirmed: enable
              });
              setStatus(enable ? tool.name + " için MCP izni verildi." : tool.name + " için MCP izni kaldırıldı.");
            } catch (error) {
              toggle.checked = !enable;
              setStatus(error.message);
            } finally {
              toggle.disabled = false;
            }
          });
          row.append(copy, toggle);
          card.append(row);
        });
        list.append(card);
      });

      // Keep removed/disabled approvals visible so users can revoke stale grants.
      const orphanedGrants = grants.filter(grant =>
        grant.status === "granted" &&
        !manifests.some(manifest =>
          manifest.manifest_id === grant.manifest_id &&
          (Array.isArray(manifest.approved_tools) ? manifest.approved_tools : []).some(entry =>
            (typeof entry === "string" ? entry : entry?.name) === grant.tool_name
          )
        )
      );
      orphanedGrants.forEach(grant => {
        const card = make("article", "mcp-manifest");
        card.append(make("strong", "", grant.manifest_id + " · eski izin"));
        card.append(make("p", "", "Bu sunucu veya araç artık yönetici onaylı listede değil. Çağrılar reddedilir; burada yalnızca eski izni kaldırabilirsin."));
        const row = make("label", "mcp-tool-row");
        const copy = make("span", "mcp-tool-copy");
        copy.append(make("strong", "", grant.tool_name));
        copy.append(make("small", "", "Eski izin · yalnızca kaldırılabilir"));
        const toggle = make("input");
        toggle.type = "checkbox";
        toggle.checked = true;
        toggle.setAttribute("aria-label", grant.tool_name + " eski MCP iznini kaldır");
        toggle.addEventListener("change", async () => {
          if (toggle.checked) return;
          toggle.disabled = true;
          try {
            await api("integrations.mcp.grants.update", {
              connectionId: connection.id,
              manifestId: grant.manifest_id,
              toolName: grant.tool_name,
              grant: false,
              confirmed: false
            });
            toggle.checked = false;
            setStatus(grant.tool_name + " için eski MCP izni temizlendi.");
          } catch (error) {
            toggle.checked = true;
            toggle.disabled = false;
            setStatus(error.message);
          }
        });
        row.append(copy, toggle);
        card.append(row);
        list.append(card);
      });
    } catch (error) {
      list.append(make("div", "workspace-empty", "MCP izinleri yüklenemedi: " + error.message));
    }
  }

  async function renderMcpAdminReview(container) {
    const section = make("section", "mcp-admin-review");
    section.append(make("h4", "", "Yönetici · MCP sunucu incelemesi"));
    section.append(make("p", "", "Bu alan yalnızca sunucu tarafından yönetici yetkisi doğrulanan hesaplarda işlem yapar. Manifest JSON'unu buraya yapıştır; sunucu alan adı izin listesi ve manifest şemasını ayrıca doğrular."));
    const editor = make("textarea");
    editor.setAttribute("aria-label", "MCP manifest JSON");
    editor.placeholder = '{ "version":"1", "id":"ornek-mcp", "name":"Örnek MCP", "endpoint":"https://mcp.example.com", "tools":[...] }';
    section.append(editor);
    const preview = make("div", "mcp-admin-tools");
    section.append(preview);
    const message = make("div", "workspace-empty", "Manifest henüz çözümlenmedi.");
    section.append(message);
    let parsedManifest = null;
    const parse = () => {
      preview.replaceChildren();
      parsedManifest = null;
      try {
        if (!editor.value.trim() || editor.value.length > 20000) throw new Error("Manifest JSON boş veya 20 KB sınırını aşıyor.");
        const candidate = JSON.parse(editor.value);
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate) || !Array.isArray(candidate.tools)) {
          throw new Error("Manifest bir JSON nesnesi ve tools dizisi içermelidir.");
        }
        if (candidate.tools.length > 40) throw new Error("En fazla 40 araç listelenebilir.");
        const names = new Set();
        candidate.tools.forEach(tool => {
          if (!tool || typeof tool.name !== "string" || names.has(tool.name)) throw new Error("Araç adları geçersiz veya yinelenmiş.");
          names.add(tool.name);
        });
        parsedManifest = candidate;
        candidate.tools.forEach(tool => {
          const label = make("label");
          const checkbox = make("input");
          checkbox.type = "checkbox";
          checkbox.value = tool.name;
          checkbox.checked = true;
          label.append(checkbox, make("span", "", tool.name + (tool.description ? " · " + tool.description : "")));
          preview.append(label);
        });
        message.textContent = "Manifest yerel JSON kontrolünden geçti. Bu, sunucu güvenlik/onay kontrolünün yerine geçmez.";
      } catch (error) {
        message.textContent = error.message;
      }
      return parsedManifest;
    };
    const parseButton = make("button", "", "Manifesti çözümle");
    parseButton.type = "button";
    parseButton.addEventListener("click", parse);
    const actions = make("div", "mcp-admin-actions");
    const approve = make("button", "", "Seçili araçları onayla");
    const reject = make("button", "", "Reddet");
    const disable = make("button", "", "Devre dışı bırak");
    [approve, reject, disable].forEach(button => { button.type = "button"; });
    const submitReview = async status => {
      const manifest = parsedManifest || parse();
      if (!manifest) return;
      const approvedTools = status === "approved"
        ? Array.from(preview.querySelectorAll('input[type="checkbox"]:checked')).map(input => input.value)
        : [];
      if (status === "approved" && !approvedTools.length) {
        message.textContent = "Onay için en az bir araç seçmelisin.";
        return;
      }
      if (!confirm("MCP manifesti için '" + status + "' yönetici kararını sunucuya göndermek istiyor musun?")) return;
      [approve, reject, disable, parseButton].forEach(button => { button.disabled = true; });
      try {
        await api("integrations.mcp.manifests.review", { manifest, status, approvedTools });
        message.textContent = "MCP inceleme kararı sunucu tarafından kaydedildi: " + status + ".";
        setStatus("MCP manifest incelemesi tamamlandı.");
      } catch (error) {
        message.textContent = error.message;
      } finally {
        [approve, reject, disable, parseButton].forEach(button => { button.disabled = false; });
      }
    };
    approve.addEventListener("click", () => submitReview("approved"));
    reject.addEventListener("click", () => submitReview("rejected"));
    disable.addEventListener("click", () => submitReview("disabled"));
    actions.append(approve, reject, disable);
    section.append(parseButton, actions);
    container.append(section);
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
    connectionList.append(make("div", "workspace-empty", "Bağlantı durumları sunucudan doğrulanıyor…"));
    connectionSection.append(connectionList);
    panel.append(connectionSection);

    const catalogSection = make("section");
    catalogSection.append(make("h4", "", "Eklenti ve servis kataloğu"));
    const catalogIntro = make("p", "", "Yalnızca sunucu tarafında desteklenen ve yetkisi doğrulanan servisler bağlanabilir. Hazırlık aşamasındaki servisler açıkça belirtilir.");
    catalogSection.append(catalogIntro);
    const filterRow = make("div", "integration-filter-row");
    const search = make("input", "integration-search");
    search.type = "search";
    search.placeholder = "Servis ara…";
    search.setAttribute("aria-label", "Eklenti kataloğunda servis ara");
    const category = make("select", "integration-category");
    category.setAttribute("aria-label", "Eklenti kategorisine göre filtrele");
    [["", "Tüm kategoriler"], ["Üretkenlik", "Üretkenlik"], ["Geliştirme", "Geliştirme"], ["İletişim", "İletişim"], ["Araştırma", "Araştırma"], ["Dosyalar", "Dosyalar"], ["Otomasyon", "Otomasyon"], ["Geliştirici araçları", "Geliştirici araçları"]].forEach(([value, label]) => {
      const option = make("option", "", label);
      option.value = value;
      category.append(option);
    });
    filterRow.append(search, category);
    catalogSection.append(filterRow);
    const catalogCount = make("small", "integration-catalog-count", "Servisler yükleniyor…");
    catalogSection.append(catalogCount);
    const grid = make("div", "integration-grid");
    catalogSection.append(grid);
    panel.append(catalogSection);
    try {
      const adminStatus = await api("integrations.admin.status");
      if (adminStatus.isAdmin === true) await renderMcpAdminReview(panel);
    } catch (error) {
      // The server remains authoritative; do not expose the admin editor on status failure.
      setStatus("Yönetici araçları için yetki durumu doğrulanamadı.");
    }

    panel.append(make("div", "integration-note",
      "Güvenlik: API anahtarları sohbet geçmişine kaydedilmez. TLS üzerinden doğrudan sunucuya gönderilir, sunucuda AES-256-GCM ile şifrelenerek saklanır; tarayıcıda kalıcı depolama yapılmaz. Bağlantılar yalnızca salt okunur işlemler için kullanılır. Dosya paylaşma, mesaj gönderme, kod yazma, dağıtım, DNS ve veritabanı değişiklikleri kapalıdır."));

    try {
      const [catalogResult, connectionResult] = await Promise.all([
        api("integrations.catalog"),
        api("integrations.connections.list")
      ]);
      const connections = Array.isArray(connectionResult.connections) ? connectionResult.connections : [];
      const catalogItems = Array.isArray(catalogResult.integrations) ? catalogResult.integrations : [];
      const catalogById = new Map(catalogItems.map(item => [item.id, item]));
      const visibleConnections = connections.filter(item => item.status === "connected" || item.status === "pending" || item.status === "revoked");
      connectionList.replaceChildren();
      if (!visibleConnections.length) connectionList.append(make("div", "workspace-empty", "Henüz bağlı hesap yok. Servis kartlarından birini seçerek güvenli bağlantı başlatabilirsin."));
      visibleConnections.forEach(connection => renderConnection(connection, connectionList));
      await renderMcpConnectionRegistration(connectionSection);
      const mcpConnections = visibleConnections.filter(connection =>
        connection.provider_id === "custom-mcp" && connection.status === "connected"
      );
      for (const connection of mcpConnections) {
        await renderMcpPermissions(connection, connectionSection);
      }

      const byProvider = new Map();
      connections.forEach(item => {
        if (["connected", "pending", "revoked"].includes(item.status) && !byProvider.has(item.provider_id)) {
          byProvider.set(item.provider_id, item);
        }
      });
      const renderedCards = [];
      providers.forEach(provider => {
        const card = make("article", "integration-card");
        card.dataset.providerName = provider.name.toLocaleLowerCase("tr");
        card.dataset.providerCategory = provider.group;
        const top = make("div", "integration-card-top");
        top.append(make("strong", "", provider.name));
        const providerConnection = byProvider.get(provider.id);
        const serverCatalogItem = catalogById.get(provider.id);
        const serverStatus = serverCatalogItem?.status || "unknown";
        const connected = providerConnection?.status === "connected";
        const pending = providerConnection?.status === "pending";
        const revoked = providerConnection?.status === "revoked";
        const status = provider.public || serverStatus === "available" ? "Açık erişim"
          : connected ? "Bağlı"
          : pending ? "Yetkilendirme bekleniyor"
          : revoked ? "Bağlantı iptal edildi"
          : serverStatus === "configuration_required" ? "Sunucu yapılandırması gerekli"
          : serverStatus === "connectable" && provider.oauth ? "Bağlı değil"
          : provider.statusLabel || (serverStatus === "planned" ? "Geliştirme aşamasında" : "Durum doğrulanamadı");
        top.append(make("span", "integration-status" + (connected ? " connected" : ""), status));
        card.append(top);
        card.append(make("p", "", serverCatalogItem?.configurationIssue || provider.detail));
        const button = make("button", "", provider.public || serverStatus === "available" ? "Kullanılabilir" : connected ? "Bağlandı" : pending ? "Yetkilendirme bekleniyor" : provider.oauth && serverStatus === "connectable" ? "Hesabı bağla" : provider.tokenAuth && serverStatus === "connectable" ? provider.actionLabel : (provider.actionLabel || "Hazırlanıyor"));
        button.type = "button";
        button.disabled = provider.public || serverStatus === "available" || connected || (!provider.oauth && !provider.tokenAuth) || serverStatus !== "connectable";
        if (provider.tokenAuth && !connected && !pending && serverStatus === "connectable") {
          button.addEventListener("click", () => {
            const existingForm = card.querySelector(".integration-token-form");
            if (existingForm) { existingForm.remove(); return; }
            const form = make("form", "integration-token-form");
            const field = make("input");
            field.type = "password";
            field.autocomplete = "off";
            field.spellcheck = false;
            field.required = true;
            field.maxLength = 4096;
            field.placeholder = provider.id === "supabase" ? "Supabase Personal Access Token (sbp_…)" : "Cloudflare API Token";
            field.setAttribute("aria-label", field.placeholder);
            const hint = make("small", "", provider.id === "supabase"
              ? "Supabase Dashboard → Account → Access Tokens bölümünden oluştur. sb_secret_ veya sb_publishable_ anahtarlarını kullanma."
              : "Cloudflare Dashboard → My Profile → API Tokens bölümünden özel token oluştur. Account Read ve Workers Scripts Read izinleri ver; Write izinleri verme.");
            hint.style.cssText = "display:block;color:var(--muted);font-size:11px;line-height:1.5;margin:4px 0 8px";
            field.style.cssText = "width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--text);margin:8px 0";
            const submit = make("button", "", "Doğrula ve güvenli kaydet");
            submit.type = "submit";
            const cancel = make("button", "", "Vazgeç");
            cancel.type = "button";
            cancel.addEventListener("click", () => { field.value = ""; form.remove(); });
            form.append(hint, field, submit, cancel);
            form.addEventListener("submit", async event => {
              event.preventDefault();
              const token = field.value.trim();
              if (!token) return;
              submit.disabled = true;
              field.disabled = true;
              submit.textContent = "Doğrulanıyor…";
              try {
                await api("integrations.token.connect", { providerId: provider.id, token });
                field.value = "";
                setStatus(provider.name + " bağlantısı doğrulandı ve şifreli olarak kaydedildi.");
                await renderIntegrationWorkspace();
              } catch (error) {
                field.value = "";
                field.disabled = false;
                submit.disabled = false;
                submit.textContent = "Tekrar dene";
                setStatus(error.message);
              }
            });
            card.append(form);
            field.focus();
          });
        }
        if (provider.oauth && !connected && !pending) {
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
        renderedCards.push(card);
      });
      const applyCatalogFilters = () => {
        const query = search.value.trim().toLocaleLowerCase("tr");
        const selectedCategory = category.value;
        let visible = 0;
        renderedCards.forEach(card => {
          const matchesText = !query || card.dataset.providerName.includes(query) ||
            card.textContent.toLocaleLowerCase("tr").includes(query);
          const matchesCategory = !selectedCategory || card.dataset.providerCategory === selectedCategory;
          const show = matchesText && matchesCategory;
          card.hidden = !show;
          if (show) visible += 1;
        });
        catalogCount.textContent = visible + " / " + renderedCards.length + " servis gösteriliyor";
        let empty = grid.querySelector(".integration-no-results");
        if (!visible && !empty) {
          empty = make("div", "workspace-empty integration-no-results", "Aramana uygun servis bulunamadı.");
          grid.append(empty);
        } else if (visible && empty) empty.remove();
      };
      search.addEventListener("input", applyCatalogFilters);
      category.addEventListener("change", applyCatalogFilters);
      applyCatalogFilters();
    } catch (error) {
      connectionList.replaceChildren(
        make("div", "workspace-empty", "Bağlantı durumu doğrulanamadı. Sunucu yanıtı alınamadı: " + error.message)
      );
      providers.forEach(provider => {
        const card = make("article", "integration-card");
        const top = make("div", "integration-card-top");
        top.append(make("strong", "", provider.name));
        top.append(make("span", "integration-status", provider.public ? "Açık erişim" : "Durum alınamadı"));
        card.append(top);
        card.append(make("p", "", provider.detail));
        if (provider.oauth) {
          const button = make("button", "", "Sunucu doğrulaması bekleniyor");
          button.type = "button";
          button.disabled = true;
          card.append(button);
        }
        grid.append(card);
      });
      setStatus("Eklenti bağlantı durumları sunucudan alınamadı. Yenile ile tekrar deneyebilirsin.");
    }
  }

  // Expose the renderer to the main workspace router as a reliable fallback.
  window.renderAlBiDuIntegrationWorkspace = renderIntegrationWorkspace;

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
