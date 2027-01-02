/* AlBiDu AI core interface localization — Turkish and English foundation. */
(() => {
  "use strict";
  const KEY = "albidu_app_language_v1";
  const dictionaries = {
    tr: {
      brandTagline:"Bilgiye açılan akıllı kapı", newChat:"Yeni", search:"Ara", projects:"Projeler",
      library:"Kitaplığımız", code:"Code", discover:"Keşfet", plugins:"Eklentiler", workspace:"Çalışma alanı",
      pinned:"Sabitlenmiş", tasks:"Sohbetler ve görevler", admin:"Yönetim Paneli", history:"Sohbet geçmişi",
      settings:"Ayarlar", collapse:"Kenar çubuğunu gizle", logout:"Çıkış yap", checking:"Oturum kontrol ediliyor…",
      upgrade:"Yükselt", share:"Paylaş", showPanel:"Yan paneli göster", hidePanel:"Yan paneli gizle",
      welcomeTitle:"Merhaba, ben AlBiDu AI.", welcomeBody:"Araştırmak, öğrenmek, yazmak ve fikirlerini geliştirmek için buradayım. Nereden başlayalım?",
      suggestions:["Bir konuyu anlaşılır şekilde açıkla","Bir iş planı oluşturmama yardım et"],
      searchPlaceholder:"Sohbetlerde ara…", login:"Giriş yap", register:"Kayıt ol", email:"E-posta", password:"Şifre",
      emailPlaceholder:"ornek@eposta.com", passwordPlaceholder:"Şifreniz", forgot:"Şifremi unuttum",
      authTitle:"AlBiDu AI'ya hoş geldiniz", authBody:"Devam etmek için hesabınıza giriş yapın veya kayıt olun.",
      captcha:"İşlemi tamamlamak için güvenlik doğrulamasını yapın.", recoveryTitle:"Şifre kurtarma",
      recoveryBody:"Kayıtlı e-posta adresinizi veya doğrulanmış telefon numaranızı kullanın.",
      registeredEmail:"Kayıtlı e-posta", registeredPhone:"Kayıtlı telefon", smsCode:"SMS kodu",
      newPassword:"Yeni şifre", sendRecovery:"Kurtarma bağlantısı gönder", verifyRecovery:"Kodu doğrula ve şifreyi yenile",
      backToLogin:"Giriş ekranına dön", securityNote:"Hesap güvenliği Supabase kimlik doğrulamasıyla sağlanır.",
      language:"Dil"
    },
    en: {
      brandTagline:"The intelligent gateway to knowledge", newChat:"New", search:"Search", projects:"Projects",
      library:"Library", code:"Code", discover:"Explore", plugins:"Plugins", workspace:"Workspace",
      pinned:"Pinned", tasks:"Chats and tasks", admin:"Admin panel", history:"Chat history",
      settings:"Settings", collapse:"Collapse sidebar", logout:"Log out", checking:"Checking session…",
      upgrade:"Upgrade", share:"Share", showPanel:"Show side panel", hidePanel:"Hide side panel",
      welcomeTitle:"Hello, I'm AlBiDu AI.", welcomeBody:"I'm here to help you research, learn, write and develop ideas. Where shall we start?",
      suggestions:["Explain a topic clearly","Help me create a business plan"],
      searchPlaceholder:"Search chats…", login:"Log in", register:"Sign up", email:"Email", password:"Password",
      emailPlaceholder:"name@example.com", passwordPlaceholder:"Your password", forgot:"Forgot password?",
      authTitle:"Welcome to AlBiDu AI", authBody:"Log in or create an account to continue.",
      captcha:"Complete the security check to continue.", recoveryTitle:"Password recovery",
      recoveryBody:"Use your registered email address or verified phone number.",
      registeredEmail:"Registered email", registeredPhone:"Registered phone", smsCode:"SMS code",
      newPassword:"New password", sendRecovery:"Send recovery link", verifyRecovery:"Verify code and reset password",
      backToLogin:"Back to login", securityNote:"Your account is secured with Supabase authentication.",
      language:"Language"
    }
  };
  const $ = (selector) => document.querySelector(selector);
  function readSavedLanguage() {
    try { return localStorage.getItem(KEY); }
    catch (error) { return null; }
  }
  function saveLanguage(language) {
    try { localStorage.setItem(KEY, language); return true; }
    catch (error) { return false; }
  }
  function getLanguage() {
    const saved = readSavedLanguage();
    if (saved === "tr" || saved === "en") return saved;
    return String(navigator.language || "tr").toLowerCase().startsWith("en") ? "en" : "tr";
  }
  function apply(language) {
    const lang = dictionaries[language] ? language : "tr";
    const d = dictionaries[lang];
    document.documentElement.lang = lang;
    const set = (selector, value) => { const node = $(selector); if (node) node.textContent = value; };
    set(".brand small",d.brandTagline);
    set("#newChat .nav-label",d.newChat); set("#searchToggle .nav-label",d.search);
    set('[data-section="Projeler"] .nav-label',d.projects);
    set('[data-section="Kitaplığımız"] .nav-label',d.library);
    set('[data-section="Code"] .nav-label',d.code);
    set('[data-section="Keşfet"] .nav-label',d.discover);
    set('[data-section="Eklentiler"] .nav-label',d.plugins);
    const sections=document.querySelectorAll(".sidebar-section");
    if(sections[0]) sections[0].textContent=d.workspace;
    set('[data-section="Sabitlenmiş"] .nav-label',d.pinned);
    set("#tasksNav .nav-label",d.tasks); set("#adminPanelBtn .nav-label",d.admin);
    if(sections[1]) sections[1].textContent=d.history;
    set("#settingsOpen .nav-label",d.settings); set("#collapseSidebar .nav-label",d.collapse);
    const logout=$("#logoutBtn"); if(logout) logout.title=d.logout;
    const userEmail=$("#userEmail"); if(userEmail && /Oturum kontrol ediliyor|Checking session/.test(userEmail.textContent)) userEmail.textContent=d.checking;
    const upgrade = $(".upgrade-top-btn");
    if (upgrade) {
      upgrade.innerHTML = '<span class="upgrade-star" aria-hidden="true">★</span> ' + d.upgrade;
      upgrade.setAttribute("aria-label", lang === "en" ? "Upgrade your AlBiDu Prime plan" : "AlBiDu Prime planını yükselt");
    }
    set("#shareBtn",d.share);
    const panel=$("#panelToggle"); if(panel && !panel.dataset.userToggled) panel.textContent=d.showPanel;
    set(".welcome h1",d.welcomeTitle); set(".welcome p",d.welcomeBody);
    document.querySelectorAll(".suggestions button").forEach((button,index)=>{ if(d.suggestions[index]) button.textContent=d.suggestions[index]; });
    const search=$("#historySearch"); if(search) search.placeholder=d.searchPlaceholder;
    set(".auth-brand h2",d.authTitle); set(".auth-brand p",d.authBody);
    set("#loginTab",d.login); set("#registerTab",d.register);
    set('label[for="authEmail"]',d.email); set('label[for="authPassword"]',d.password);
    const email=$("#authEmail"); if(email) email.placeholder=d.emailPlaceholder;
    const password=$("#authPassword"); if(password) password.placeholder=d.passwordPlaceholder;
    set("#authSubmit", $("#loginTab")?.classList.contains("active") ? d.login : d.register);
    const captcha=$(".auth-captcha p"); if(captcha) captcha.textContent=d.captcha;
    set("#forgotPasswordBtn",d.forgot); set("#recoveryTitle",d.recoveryTitle); set("#recoveryDescription",d.recoveryBody);
    set('label[for="recoveryEmail"]',d.registeredEmail); set('label[for="recoveryPhone"]',d.registeredPhone);
    set('label[for="recoveryCode"]',d.smsCode); set('label[for="recoveryNewPassword"]',d.newPassword);
    set("#recoverySendBtn",d.sendRecovery); set("#recoveryVerifyBtn",d.verifyRecovery); set("#recoveryBackBtn",d.backToLogin);
    const recoveryChoices=document.querySelectorAll("#recoveryMethodChoice label");
    if(recoveryChoices[0]) recoveryChoices[0].lastChild.textContent=" "+d.email;
    if(recoveryChoices[1]) recoveryChoices[1].lastChild.textContent=lang==="en"?" Phone (SMS)":" Telefon (SMS)";
    set(".auth-note",d.securityNote);
    const picker=$("#appLanguageSelect");
    if(picker) {
      picker.value=lang;
      picker.setAttribute("aria-label",d.language);
      picker.title=d.language;
    }
    window.albiduAppLanguage=lang;
  }
  function init() {
    const actions=$(".top-actions");
    if(actions && !$("#appLanguageSelect")) {
      const select=document.createElement("select");
      select.id="appLanguageSelect";
      select.setAttribute("aria-label","Language / Dil");
      select.title="Language / Dil";
      select.style.cssText="background:#122545;color:#edf4ff;border:1px solid #263d60;border-radius:10px;padding:8px 9px;max-width:116px";
      select.innerHTML='<option value="tr">Türkçe</option><option value="en">English</option>';
      actions.prepend(select);
      select.addEventListener("change",()=>{saveLanguage(select.value);apply(select.value);});
    }
    apply(getLanguage());
    ["#loginTab","#registerTab"].forEach(selector=>$(selector)?.addEventListener("click",()=>setTimeout(()=>apply(getLanguage()),0)));
    const panel=$("#panelToggle");
    if(panel) panel.addEventListener("click",()=>{panel.dataset.userToggled="true";const d=dictionaries[getLanguage()];panel.textContent=$("#workspacePanel")?.classList.contains("hidden")?d.showPanel:d.hidePanel;});
  }
  window.albiduI18nApply=apply;
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
})();