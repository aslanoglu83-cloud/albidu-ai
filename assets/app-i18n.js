/* AlBiDu AI core interface localization — Turkish and English foundation. */
(() => {
  "use strict";
  const KEY = "albidu_app_language_v1";
  const dictionaries = {
    tr: {
      brandTagline:"Bilgiye açılan akıllı kapı", newChat:"Yeni", search:"Ara", projects:"Projeler",
      library:"Kitaplığımız", code:"Code", aiStudio:"AI Studio", dataStudio:"Data Studio", discover:"Keşfet", plugins:"Eklentiler", workspace:"Çalışma alanı",
      pinned:"Sabitlenmiş", tasks:"Sohbetler ve görevler", admin:"Yönetim Paneli", history:"Sohbet geçmişi",
      settings:"Ayarlar", collapse:"Kenar çubuğunu gizle", logout:"Çıkış yap", checking:"Oturum kontrol ediliyor…",
      upgrade:"Yükselt", share:"Paylaş", showPanel:"Yan paneli göster", hidePanel:"Yan paneli gizle",
      welcomeTitle:"Merhaba, ben AlBiDu AI.", welcomeBody:"Araştırmak, öğrenmek, yazmak ve fikirlerini geliştirmek için buradayım. Nereden başlayalım?",
      suggestions:["Bir konuyu anlaşılır şekilde açıkla","Bir iş planı oluşturmama yardım et","Güncel bir konuyu araştır","Bir metni düzenle ve geliştir"],
      upgradeMenu:"Planını yükselt", camera:"Kamera", photos:"Fotoğraflar", files:"Dosyalar", pluginsMenu:"Eklentiler",
      searchPlaceholder:"Sohbetlerde ara…", login:"Giriş yap", register:"Kayıt ol", email:"E-posta", password:"Şifre",
      emailPlaceholder:"ornek@eposta.com", passwordPlaceholder:"Şifreniz", registerPasswordPlaceholder:"En az 12 karakter; büyük/küçük harf, rakam ve sembol", forgot:"Şifremi unuttum",
      authTitle:"AlBiDu AI'ya hoş geldiniz", authBody:"Devam etmek için hesabınıza giriş yapın veya kayıt olun.",
      captcha:"İşlemi tamamlamak için güvenlik doğrulamasını yapın.", recoveryTitle:"Şifre kurtarma",
      recoveryBody:"Kayıtlı e-posta adresinizi veya doğrulanmış telefon numaranızı kullanın.", recoveryTitleReset:"Yeni şifre belirleyin", recoveryTitleSms:"SMS doğrulaması",
      registeredEmail:"Kayıtlı e-posta", registeredPhone:"Kayıtlı telefon", smsCode:"SMS kodu",
      newPassword:"Yeni şifre", sendRecovery:"Kurtarma bağlantısı gönder", verifyRecovery:"Kodu doğrula ve şifreyi yenile",
      backToLogin:"Giriş ekranına dön", securityNote:"Hesap güvenliği Supabase kimlik doğrulamasıyla sağlanır.",
      language:"Dil",
      composerPlaceholder:"AlBiDu AI'ya mesaj yaz...", composerNote:"Enter: gönder · Shift + Enter: yeni satır",
      panelTitle:"Yan panel", panelDescription:"Çalışma alanı araçları burada görüntülenir.",
      settingsTitle:"Ayarlar", preferences:"AlBiDu AI tercihleri", theme:"Tema", appearance:"Arayüz görünümü",
      dark:"Koyu", light:"Açık", instructions:"Asistan talimatları", responsePreferences:"Yanıt tercihlerin",
      instructionsPlaceholder:"Asistan için talimatlar...", about:"Hakkımda", personalize:"Yanıtları kişiselleştirmek için",
      aboutPlaceholder:"Hakkımda...", memory:"Bellek", memoryDescription:"Tercihlerin hesap ayarlarında saklanır.",
      agentToolsHeading:"AI ajanı araç izinleri",agentToolsHelp:"Yalnızca salt okunur araçlar açılır. Asistan, seçtiğin bağlı hesaplardan yalnızca isteğinle ilgili bilgileri okuyabilir.",
      agentGithub:"GitHub depo ve iş akışı bilgilerini oku",agentGoogle:"Google Workspace e-posta, Drive ve takvimini oku",
      agentSlack:"Slack kanal ve mesajlarını oku",agentPubmed:"PubMed bilimsel literatüründe ara",agentWorkspace:"AlBiDu projelerimi, kodlarımı ve kitaplığımı oku",
      aiStudioDescription:"Özel asistan profilleri oluştur. Bağlı hesapların ve AlBiDu çalışma alanının salt okunur araçlarını Ayarlar > AI ajanı araç izinleri bölümünden etkinleştir.",agentWorkspace:"AlBiDu projelerimi, kodlarımı ve kitaplığımı oku",
      aiStudioDescription:"Özel asistan profilleri oluştur. Bağlı hesapların ve AlBiDu çalışma alanının salt okunur araçlarını Ayarlar > AI ajanı araç izinleri bölümünden etkinleştir.",
      accountEmail:"Hesap e-postası", phoneVerification:"Telefon numarası doğrulama",
      phoneHelp:"Telefonunuzu doğrulayarak şifre kurtarma sırasında SMS kullanabilirsiniz. Numara yalnızca SMS kodu doğrulandıktan sonra kurtarma yöntemi olarak kabul edilir.",
      registeredPhoneSetting:"Kayıtlı telefon", notVerified:"Henüz doğrulanmadı", mobileTurkey:"Cep telefonu (Türkiye)",
      smsVerificationCode:"SMS doğrulama kodu", smsCodePlaceholder:"SMS ile gelen kod",
      sendSmsCode:"SMS doğrulama kodu gönder", verifyPhone:"Telefonu doğrula",
      smsProviderRequirement:"SMS doğrulaması için Supabase Auth içinde Phone confirmations açık ve SMS sağlayıcısı yapılandırılmış olmalıdır.",
      prime:"AlBiDu Prime", primeDescription:"Daha fazla özellik ve kullanım için üyelik planlarını incele.",
      upgradePlan:"Planını yükselt", save:"Kaydet",
      primeDescriptionLong:"Paketi seçin ve ödeme bilgilerinizi girin. Kart bilgileriniz AlBiDu AI tarafından alınmaz; güvenli ödeme sayfasında iyzico üzerinden tamamlanır.",
      primeRenewalNotice:"Bu ödeme tek seferliktir; otomatik yenileme yapılmaz. Paket süresi sonunda devam etmek için yeniden satın almanız gerekir.",
      primePaymentsUnavailable:"Prime ödemeleri henüz etkin değil. Ödeme altyapısı doğrulanana kadar kişisel bilgi veya ödeme alınmayacak.",
      paymentsUnavailableButton:"Ödemeler henüz etkin değil",
      monthly:"Aylık", quarterly:"3 Aylık", semiannual:"6 Aylık", annual:"Yıllık",
      firstName:"Ad", surname:"Soyad", phoneInternational:"Telefon (uluslararası format)", identityNumber:"Kimlik numarası",
      city:"Şehir", billingAddress:"Fatura adresi", country:"Ülke", primePrivacy:"Kimlik ve adres bilgileri yalnızca ödeme sağlayıcısının zorunlu alıcı doğrulaması için iletilir; bu form kart numarası veya CVV istemez. Ödeme sistemi şu anda kapalıysa işlem başlatılmaz.",
      cancel:"Vazgeç", securePayment:"Güvenli ödemeye geç"
    },
    en: {
      brandTagline:"The intelligent gateway to knowledge", newChat:"New", search:"Search", projects:"Projects",
      library:"Library", code:"Code", aiStudio:"AI Studio", dataStudio:"Data Studio", discover:"Explore", plugins:"Plugins", workspace:"Workspace",
      pinned:"Pinned", tasks:"Chats and tasks", admin:"Admin panel", history:"Chat history",
      settings:"Settings", collapse:"Collapse sidebar", logout:"Log out", checking:"Checking session…",
      upgrade:"Upgrade", share:"Share", showPanel:"Show side panel", hidePanel:"Hide side panel",
      welcomeTitle:"Hello, I'm AlBiDu AI.", welcomeBody:"I'm here to help you research, learn, write and develop ideas. Where shall we start?",
      suggestions:["Explain a topic clearly","Help me create a business plan","Research a current topic","Edit and improve a text"],
      upgradeMenu:"Upgrade plan", camera:"Camera", photos:"Photos", files:"Files", pluginsMenu:"Plugins",
      searchPlaceholder:"Search chats…", login:"Log in", register:"Sign up", email:"Email", password:"Password",
      emailPlaceholder:"name@example.com", passwordPlaceholder:"Your password", registerPasswordPlaceholder:"At least 12 characters; uppercase/lowercase, number and symbol", forgot:"Forgot password?",
      authTitle:"Welcome to AlBiDu AI", authBody:"Log in or create an account to continue.",
      captcha:"Complete the security check to continue.", recoveryTitle:"Password recovery",
      recoveryBody:"Use your registered email address or verified phone number.", recoveryTitleReset:"Set a new password", recoveryTitleSms:"SMS verification",
      registeredEmail:"Registered email", registeredPhone:"Registered phone", smsCode:"SMS code",
      newPassword:"New password", sendRecovery:"Send recovery link", verifyRecovery:"Verify code and reset password",
      backToLogin:"Back to login", securityNote:"Your account is secured with Supabase authentication.",
      language:"Language",
      composerPlaceholder:"Message AlBiDu AI...", composerNote:"Enter: send · Shift + Enter: new line",
      panelTitle:"Side panel", panelDescription:"Workspace tools appear here.",
      settingsTitle:"Settings", preferences:"AlBiDu AI preferences", theme:"Theme", appearance:"Appearance",
      dark:"Dark", light:"Light", instructions:"Assistant instructions", responsePreferences:"Response preferences",
      instructionsPlaceholder:"Instructions for the assistant...", about:"About me", personalize:"To personalize responses",
      aboutPlaceholder:"About me...", memory:"Memory", memoryDescription:"Your preferences are stored in account settings.",
      agentToolsHeading:"AI agent tool permissions",agentToolsHelp:"Only read-only tools are enabled. The assistant can read relevant information only from the connected accounts you select.",
      agentGithub:"Read GitHub repository and workflow information",agentGoogle:"Read Google Workspace email, Drive and calendar",
      agentSlack:"Read Slack channels and messages",agentPubmed:"Search scientific literature in PubMed",agentWorkspace:"Read my AlBiDu projects, code and library",
      aiStudioDescription:"Create custom assistant profiles. Enable read-only tools for connected accounts and your AlBiDu workspace under Settings > AI agent tool permissions.",agentWorkspace:"Read my AlBiDu projects, code and library",
      aiStudioDescription:"Create custom assistant profiles. Enable read-only tools for connected accounts and your AlBiDu workspace under Settings > AI agent tool permissions.",
      accountEmail:"Account email", phoneVerification:"Phone number verification",
      phoneHelp:"Verify your phone to use SMS during password recovery. A number is accepted as a recovery method only after its SMS code is verified.",
      registeredPhoneSetting:"Registered phone", notVerified:"Not verified yet", mobileTurkey:"Mobile phone (Türkiye)",
      smsVerificationCode:"SMS verification code", smsCodePlaceholder:"Code sent by SMS",
      sendSmsCode:"Send SMS verification code", verifyPhone:"Verify phone",
      smsProviderRequirement:"SMS verification requires Phone confirmations to be enabled in Supabase Auth and an SMS provider to be configured.",
      prime:"AlBiDu Prime", primeDescription:"Explore membership plans for more features and usage.",
      upgradePlan:"Upgrade plan", save:"Save",
      primeDescriptionLong:"Choose a plan and enter your billing details. AlBiDu AI does not collect card details; payment is completed securely through iyzico.",
      primeRenewalNotice:"This is a one-time payment; it does not renew automatically. To continue after the plan period ends, you must purchase again.",
      primePaymentsUnavailable:"Prime payments are not enabled yet. No personal or payment information will be collected until the payment infrastructure is verified.",
      paymentsUnavailableButton:"Payments are not enabled yet",
      monthly:"Monthly", quarterly:"3 months", semiannual:"6 months", annual:"Annual",
      firstName:"First name", surname:"Last name", phoneInternational:"Phone (international format)", identityNumber:"National ID number",
      city:"City", billingAddress:"Billing address", country:"Country", primePrivacy:"Identity and address details are shared only for mandatory payment-provider recipient verification. This form does not request a card number or CVV. If payments are disabled, no transaction will be started.",
      cancel:"Cancel", securePayment:"Continue to secure payment"
    }
  };
  const $ = (selector) => document.querySelector(selector);
  function setFirstTextWithin(node, value) {
    if (!node || !value) return;
    const textNode = Array.from(node.childNodes).find(child => child.nodeType === Node.TEXT_NODE);
    if (textNode) textNode.textContent = value;
    else node.insertBefore(document.createTextNode(value), node.firstChild);
  }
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
    const browserLanguage = String(navigator.language || "en").toLowerCase();
    return browserLanguage.startsWith("tr") ? "tr" : "en";
  }
  function apply(language) {
    const lang = dictionaries[language] ? language : "tr";
    const d = dictionaries[lang];
    document.documentElement.lang = lang;
    window.albiduAppLanguage = lang;
    const set = (selector, value) => { const node = $(selector); if (node) node.textContent = value; };
    const setFirstText = (selector, value) => {
      const node = $(selector);
      if (!node) return;
      const textNode = Array.from(node.childNodes).find(child => child.nodeType === Node.TEXT_NODE);
      if (textNode) textNode.textContent = value;
      else node.insertBefore(document.createTextNode(value), node.firstChild);
    };
    set(".brand small",d.brandTagline);
    set("#newChat .nav-label",d.newChat); set("#searchToggle .nav-label",d.search);
    set('[data-section="Projeler"] .nav-label',d.projects);
    set('[data-section="Kitaplığımız"] .nav-label',d.library);
    set('[data-section="Code"] .nav-label',d.code);
    set('[data-section="AI Studio"] .nav-label',d.aiStudio);
    set('[data-section="Data Studio"] .nav-label',d.dataStudio);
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
    const menuLabels = [
      ["#plusMenu button[data-action='upgrade']",d.upgradeMenu],
      ["#plusMenu button[data-action='camera']",d.camera],
      ["#plusMenu button[data-action='photos']",d.photos],
      ["#plusMenu button[data-action='files']",d.files],
      ["#plusMenu button[data-action='plugins']",d.pluginsMenu]
    ];
    menuLabels.forEach(([selector,label])=>set(selector,label));
    const search=$("#historySearch"); if(search) search.placeholder=d.searchPlaceholder;
    set(".auth-brand h2",d.authTitle); set(".auth-brand p",d.authBody);
    set("#loginTab",d.login); set("#registerTab",d.register);
    set('label[for="authEmail"]',d.email); set('label[for="authPassword"]',d.password);
    const email=$("#authEmail"); if(email) email.placeholder=d.emailPlaceholder;
    const password=$("#authPassword");
    if(password) password.placeholder=$("#registerTab")?.classList.contains("active") ? d.registerPasswordPlaceholder : d.passwordPlaceholder;
    set("#authSubmit", $("#loginTab")?.classList.contains("active") ? d.login : d.register);
    const captcha=$(".auth-captcha p"); if(captcha) captcha.textContent=d.captcha;
    set("#forgotPasswordBtn",d.forgot);
    const recoveryTitle=$("#recoveryTitle");
    if(recoveryTitle) {
      const titleMap = lang === "en"
        ? {"Şifre kurtarma":d.recoveryTitle,"Yeni şifre belirleyin":d.recoveryTitleReset,"SMS doğrulaması":d.recoveryTitleSms}
        : {"Password recovery":d.recoveryTitle,"Set a new password":d.recoveryTitleReset,"SMS verification":d.recoveryTitleSms};
      if(titleMap[recoveryTitle.textContent]) recoveryTitle.textContent=titleMap[recoveryTitle.textContent];
    }
    set("#recoveryDescription",d.recoveryBody);
    set('label[for="recoveryEmail"]',d.registeredEmail); set('label[for="recoveryPhone"]',d.registeredPhone);
    set('label[for="recoveryCode"]',d.smsCode); set('label[for="recoveryNewPassword"]',d.newPassword);
    const recoverySend=$("#recoverySendBtn");
    if(recoverySend) {
      const sendMap = lang === "en"
        ? {"Kurtarma bağlantısı gönder":d.sendRecovery,"İstek gönderildi":"Request sent"}
        : {"Send recovery link":d.sendRecovery,"Request sent":"İstek gönderildi"};
      if(sendMap[recoverySend.textContent]) recoverySend.textContent=sendMap[recoverySend.textContent];
    }
    const recoveryVerify=$("#recoveryVerifyBtn");
    if(recoveryVerify) {
      const verifyMap = lang === "en"
        ? {"Kodu doğrula ve şifreyi yenile":d.verifyRecovery,"Yeni şifreyi kaydet":"Save new password"}
        : {"Verify code and reset password":d.verifyRecovery,"Save new password":"Yeni şifreyi kaydet"};
      if(verifyMap[recoveryVerify.textContent]) recoveryVerify.textContent=verifyMap[recoveryVerify.textContent];
    }
    set("#recoveryBackBtn",d.backToLogin);
    const recoveryChoices=document.querySelectorAll("#recoveryMethodChoice label");
    if(recoveryChoices[0]) recoveryChoices[0].lastChild.textContent=" "+d.email;
    if(recoveryChoices[1]) recoveryChoices[1].lastChild.textContent=lang==="en"?" Phone (SMS)":" Telefon (SMS)";
    set(".auth-note",d.securityNote);
    set("#prompt",d.composerPlaceholder);
    const composerNote=$(".composer-note"); if(composerNote) composerNote.textContent=d.composerNote;
    set("#panelTitle",d.panelTitle); set("#panelDescription",d.panelDescription);
    set(".settings-head h3",d.settingsTitle);
    set(".settings-content > h4",d.preferences);
    const settingStrong=[d.theme,d.instructions,d.about,d.memory,d.accountEmail,d.prime];
    document.querySelectorAll(".settings-content > .setting-row .setting-copy strong").forEach((node,index)=>{if(settingStrong[index])node.textContent=settingStrong[index];});
    const settingSmall=[d.appearance,d.responsePreferences,d.personalize,d.memoryDescription,d.primeDescription];
    document.querySelectorAll(".settings-content > .setting-row .setting-copy small").forEach((node,index)=>{if(settingSmall[index])node.textContent=settingSmall[index];});
    set("#settingTheme option[value='dark']",d.dark); set("#settingTheme option[value='light']",d.light);
    const instructions=$("#settingInstructions"); if(instructions) instructions.placeholder=d.instructionsPlaceholder;
    const about=$("#settingAbout"); if(about) about.placeholder=d.aboutPlaceholder;
    set("#agentToolsHeading",d.agentToolsHeading); set("#agentToolsHelp",d.agentToolsHelp);
    const agentToolLabels=[d.agentGithub,d.agentGoogle,d.agentSlack,d.agentPubmed,d.agentWorkspace];
    document.querySelectorAll(".agent-tool-permissions label").forEach((node,index)=>{const input=node.querySelector("input");if(input&&agentToolLabels[index]){node.textContent="";node.append(input,document.createTextNode(" "+agentToolLabels[index]));}});
    set("#accountPhoneHeading",d.phoneVerification);
    setFirstText(".account-phone-panel > .auth-help",d.phoneHelp);
    const phoneStatus=$("#accountPhoneStatus");
    if(phoneStatus) {
      const phoneStatusMap = lang === "en"
        ? {"Henüz doğrulanmadı":"Not verified yet","Doğrulanmış":"Verified","Doğrulama bekliyor":"Verification pending"}
        : {"Not verified yet":"Henüz doğrulanmadı","Verified":"Doğrulanmış","Verification pending":"Doğrulama bekliyor"};
      if(phoneStatusMap[phoneStatus.textContent]) phoneStatus.textContent=phoneStatusMap[phoneStatus.textContent];
    }
    setFirstText('label[for="accountPhoneInput"]',d.mobileTurkey);
    setFirstText('label[for="accountPhoneOtp"]',d.smsVerificationCode);
    const phoneInput=$("#accountPhoneInput"); if(phoneInput) phoneInput.placeholder="+90 5XX XXX XX XX";
    const otpInput=$("#accountPhoneOtp"); if(otpInput) otpInput.placeholder=d.smsCodePlaceholder;
    set("#accountPhoneSendBtn",d.sendSmsCode); set("#accountPhoneVerifyBtn",d.verifyPhone);
    const phoneHelp=$("#accountPhoneHelp");
    if(phoneHelp) {
      const phoneHelpMap = lang === "en"
        ? {
            "SMS doğrulaması için Supabase Auth içinde Phone confirmations açık ve SMS sağlayıcısı yapılandırılmış olmalıdır.":d.smsProviderRequirement,
            "SMS doğrulama isteği gönderiliyor…":"Sending SMS verification request…",
            "SMS kodu gönderildi. Kodu 60 saniye içinde girerek numaranızı doğrulayın.":"SMS code sent. Enter it within 60 seconds to verify your number.",
            "Telefon numaranız doğrulandı. Şifre kurtarmada SMS yöntemini kullanabilirsiniz.":"Your phone number is verified. You can use SMS for password recovery."
          }
        : {
            "SMS verification requires Phone confirmations to be enabled in Supabase Auth and an SMS provider to be configured.":d.smsProviderRequirement,
            "Sending SMS verification request…":"SMS doğrulama isteği gönderiliyor…",
            "SMS code sent. Enter it within 60 seconds to verify your number.":"SMS kodu gönderildi. Kodu 60 saniye içinde girerek numaranızı doğrulayın.",
            "Your phone number is verified. You can use SMS for password recovery.":"Telefon numaranız doğrulandı. Şifre kurtarmada SMS yöntemini kullanabilirsiniz."
          };
      if(phoneHelpMap[phoneHelp.textContent]) phoneHelp.textContent=phoneHelpMap[phoneHelp.textContent];
    }
    const settingsUpgrade=$(".settings-upgrade-btn[data-action='upgrade']");
    if(settingsUpgrade) settingsUpgrade.textContent="★ "+d.upgradePlan;
    const settingsStatus=$("#settingsSaveStatus");
    if(settingsStatus) {
      const settingsStatusMap = lang === "en"
        ? {"Ayarlar":"Settings","Ayarlar yükleniyor…":"Loading settings…","Kaydetmek için giriş yapın.":"Log in to save settings.","Kaydediliyor…":"Saving…","Ayarlar hesabınıza kaydedildi.":"Settings saved to your account."}
        : {"Settings":"Ayarlar","Loading settings…":"Ayarlar yükleniyor…","Log in to save settings.":"Kaydetmek için giriş yapın.","Saving…":"Kaydediliyor…","Settings saved to your account.":"Ayarlar hesabınıza kaydedildi."};
      if(settingsStatusMap[settingsStatus.textContent]) settingsStatus.textContent=settingsStatusMap[settingsStatus.textContent];
      else if(lang==="en" && settingsStatus.textContent.startsWith("Ayarlar yüklenemedi: ")) settingsStatus.textContent=settingsStatus.textContent.replace("Ayarlar yüklenemedi: ","Settings could not be loaded: ");
      else if(lang==="en" && settingsStatus.textContent.startsWith("Kaydetme başarısız: ")) settingsStatus.textContent=settingsStatus.textContent.replace("Kaydetme başarısız: ","Save failed: ");
      else if(lang==="tr" && settingsStatus.textContent.startsWith("Settings could not be loaded: ")) settingsStatus.textContent=settingsStatus.textContent.replace("Settings could not be loaded: ","Ayarlar yüklenemedi: ");
      else if(lang==="tr" && settingsStatus.textContent.startsWith("Save failed: ")) settingsStatus.textContent=settingsStatus.textContent.replace("Save failed: ","Kaydetme başarısız: ");
    }
    set("#settingsSave",d.save);
    const prime=$("#primeOverlay");
    if(prime) {
      set("#primeTitle",d.prime);
      set(".prime-dialog > p",d.primeDescriptionLong);
      set("#primeRenewalNotice",d.primeRenewalNotice);
      set("#primeAvailabilityNotice",d.primePaymentsUnavailable);
      set("#primePayButton",window.albiduPrimePaymentsEnabled === true ? d.securePayment : d.paymentsUnavailableButton);
      const availabilityNotice=$("#primeAvailabilityNotice");
      if(availabilityNotice) availabilityNotice.classList.toggle("hidden",window.albiduPrimePaymentsEnabled === true);
      const payButton=$("#primePayButton");
      if(payButton) payButton.disabled=window.albiduPrimePaymentsEnabled !== true;
      const planLabels=[d.monthly,d.quarterly,d.semiannual,d.annual];
      prime.querySelectorAll(".prime-plan strong").forEach((node,index)=>{if(planLabels[index])node.textContent=planLabels[index];});
      const fieldLabels=[d.firstName,d.surname,d.email,d.phoneInternational,d.identityNumber,d.city,d.billingAddress,d.country];
      prime.querySelectorAll(".prime-fields label").forEach((node,index)=>setFirstTextWithin(node,fieldLabels[index]));
      set("#primePrivacy",d.primePrivacy); set("#primeCancel",d.cancel);
      set("#primePayButton",window.albiduPrimePaymentsEnabled === true ? d.securePayment : d.paymentsUnavailableButton);
    }
    const currentStatus=$("#status");
    if(currentStatus?.textContent && typeof window.albiduTranslateMessage === "function") {
      currentStatus.textContent=window.albiduTranslateMessage(currentStatus.textContent);
    }
    const currentAuthMessage=$("#authMessage");
    if(currentAuthMessage?.textContent && typeof window.albiduTranslateMessage === "function") {
      currentAuthMessage.textContent=window.albiduTranslateMessage(currentAuthMessage.textContent);
    }
    const adminPanel=$("#workspacePanel");
    if(adminPanel?.classList.contains("admin-mode") && typeof window.albiduRenderAdminDashboard === "function") {
      const adminWasHidden=adminPanel.classList.contains("hidden");
      const adminRender=window.albiduRenderAdminDashboard();
      if(adminWasHidden && adminRender && typeof adminRender.then==="function") {
        adminRender.then(()=>{adminPanel.classList.add("hidden");$("#panelToggle").textContent=d.showPanel;});
      }
    }
    const activeSection=window.albiduActiveWorkspaceSection;
    const localizedSections=["Projeler","Kitaplığımız","Code","Keşfet","Eklentiler","Sabitlenmiş","Sohbetler ve görevler"];
    if(activeSection && localizedSections.includes(activeSection) && !$("#workspacePanel")?.classList.contains("admin-mode") && typeof window.albiduRenderWorkspaceSection === "function") {
      const form=$("#workspaceForm");
      const snapshot=form?{name:$("#workspaceName")?.value||"",body:$("#workspaceBody")?.value||"",editIndex:form.dataset.editIndex}:null;
      const taskForm=$("#taskCreateForm");
      const taskSnapshot=taskForm?{
        kind:$("#taskKind")?.value||"reminder",title:$("#taskTitle")?.value||"",details:$("#taskDetails")?.value||"",
        dueAt:$("#taskDueAt")?.value||"",remindAt:$("#taskRemindAt")?.value||"",
        recurrence:$("#taskRecurrence")?.value||"none",leadDays:$("#taskLeadDays")?.value||"0"
      }:null;
      const panelWasHidden=$("#workspacePanel")?.classList.contains("hidden")===true;
      const renderResult=activeSection==="Sohbetler ve görevler"
        ? window.albiduRenderTaskWorkspace?.()
        : window.albiduRenderWorkspaceSection(activeSection);
      if(snapshot && $("#workspaceForm")) {
        $("#workspaceName").value=snapshot.name;
        $("#workspaceBody").value=snapshot.body;
        if(snapshot.editIndex!==undefined) {
          $("#workspaceForm").dataset.editIndex=snapshot.editIndex;
          $("#workspaceForm").querySelector("button").textContent=window.albiduI18nText?.("Değişiklikleri kaydet")||"Değişiklikleri kaydet";
        }
      }
      if(activeSection!=="Sohbetler ve görevler" && panelWasHidden) {
        $("#workspacePanel")?.classList.add("hidden");
        $("#panelToggle").textContent=d.showPanel;
      }
      if(activeSection==="Sohbetler ve görevler" && renderResult && typeof renderResult.then==="function") {
        renderResult.then(()=>{
          if(taskSnapshot && $("#taskCreateForm")) {
            $("#taskKind").value=taskSnapshot.kind; $("#taskTitle").value=taskSnapshot.title;
            $("#taskDetails").value=taskSnapshot.details; $("#taskDueAt").value=taskSnapshot.dueAt;
            $("#taskRemindAt").value=taskSnapshot.remindAt; $("#taskRecurrence").value=taskSnapshot.recurrence;
            $("#taskLeadDays").value=taskSnapshot.leadDays;
          }
          if(panelWasHidden) {
            $("#workspacePanel")?.classList.add("hidden");
            $("#panelToggle").textContent=d.showPanel;
          }
        });
      }
    }
    ["#appLanguageSelect","#authLanguageSelect"].forEach(selector=>{
      const picker=$(selector);
      if(picker) {
        picker.value=lang;
        picker.setAttribute("aria-label",d.language);
        picker.title=d.language;
      }
    });
  }
  function init() {
    const createLanguagePicker = (container, id, prepend = false) => {
      if(!container || $("#"+id)) return;
      const select=document.createElement("select");
      select.id=id;
      select.setAttribute("aria-label","Language / Dil");
      select.title="Language / Dil";
      select.style.cssText="background:#122545;color:#edf4ff;border:1px solid #263d60;border-radius:10px;padding:8px 9px;max-width:116px";
      select.innerHTML='<option value="tr">Türkçe</option><option value="en">English</option>';
      if(prepend) container.prepend(select); else container.appendChild(select);
      select.addEventListener("change",()=>{saveLanguage(select.value);apply(select.value);});
    };
    createLanguagePicker($(".top-actions"),"appLanguageSelect",true);
    createLanguagePicker($(".auth-brand"),"authLanguageSelect",false);
    apply(getLanguage());
    ["#loginTab","#registerTab"].forEach(selector=>$(selector)?.addEventListener("click",()=>setTimeout(()=>apply(getLanguage()),0)));
    const panel=$("#panelToggle");
    if(panel) panel.addEventListener("click",()=>{panel.dataset.userToggled="true";const d=dictionaries[getLanguage()];panel.textContent=$("#workspacePanel")?.classList.contains("hidden")?d.showPanel:d.hidePanel;});
  }

  const uiMessageTranslations = {"Ödeme doğrulandı. Prime üyeliğiniz etkinleştirildi; oturum bilgileri yenileniyor.":"Payment verified. Your Prime membership is active; refreshing session information.","Ödeme doğrulanamadı veya tamamlanmadı. Hesabınızdan ücret alındığını düşünüyorsanız destek ekibine işlem referansıyla başvurun.":"Payment could not be verified or was not completed. If you believe you were charged, contact support with the transaction reference.","Ödeme servisi şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.":"The payment service is currently unavailable. Please try again later.","Ödeme sonucu bilinmiyor.":"Payment result is unknown.","Excel dosyası hazırlandı ve indirildi.":"The Excel file is ready and has been downloaded.","Word belgesi hazırlandı ve indirildi.":"The Word document is ready and has been downloaded.","PDF penceresi açılamadı. Tarayıcıda açılır pencere iznini etkinleştirin.":"The PDF window could not be opened. Enable pop-ups in your browser.","PDF penceresi açılamadı. Tarayıcı açılır pencere iznini etkinleştirin.":"The PDF window could not be opened. Enable pop-ups in your browser.","PDF'ye aktarılacak önceki bir AlBiDu AI yanıtı bulunamadı.":"No previous AlBiDu AI response was found to export as a PDF.","Son AlBiDu AI yanıtı yazdırma penceresinde açıldı. Hedef olarak “PDF olarak kaydet” seçin; bu işlem henüz doğrudan indirme değildir.":"The latest AlBiDu AI response opened in the print window. Select “Save as PDF” as the destination; this does not directly download a PDF.","Devam eden yanıt tamamlanınca başka bir sohbete geçebilirsiniz.":"You can switch to another chat after the current response finishes.","Devam eden yanıt tamamlanınca yeni sohbet başlatabilirsiniz.":"You can start a new chat after the current response finishes.","Devam eden yanıt tamamlanmadan çıkış yapılamaz.":"You cannot log out until the current response finishes.","Ek kaldırıldı.":"Attachment removed.","Toplam ek boyutu 10 MB sınırını aşıyor; kalan dosyalar eklenmedi.":"The total attachment size exceeds the 10 MB limit; remaining files were not added.","Eklerin toplam metin sınırı doldu; kalan dosyalar eklenmedi.":"The total extracted-text limit was reached; remaining files were not added.","Sayfa bağlantısı panoya kopyalandı.":"Page link copied to clipboard.","Paylaşım başlatılamadı.":"Sharing could not be started.","Prime paketini satın almak için önce giriş yapın.":"Log in before purchasing a Prime plan.","Oturum bulunamadı. Yeniden giriş yapın.":"Session not found. Please log in again.","Ödeme e-posta adresi oturum hesabınızla aynı olmalıdır.":"The payment email address must match the signed-in account.","Güvenli ödeme sayfasına yönlendiriliyorsunuz…":"Redirecting you to the secure payment page…","Ödeme başlatılamadı.":"Payment could not be started.","Eklenti bağlantıları henüz etkinleştirilmedi.":"Plugin connections have not been enabled yet.","Görsel seçildi. Görsel analizi henüz etkinleştirilmedi; şu anda metin belgeleri destekleniyor.":"Image selected. Image analysis is not enabled yet; text documents are currently supported.","AlBiDu AI yanıt hazırlıyor…":"AlBiDu AI is preparing a response…","GitHub dosyası güvenli bağlantı üzerinden okunuyor…":"Reading the GitHub file through a secure connection…","GitHub dosyası okundu; kod incelemesi hazırlanıyor…":"GitHub file read; preparing code review…","Excel dışa aktarma başarısız: ":"Excel export failed: ","Word dışa aktarma başarısız: ":"Word export failed: ","Çıkış yapılamadı: ":"Could not log out: ","Cihaz yedeği oluşturulamadı; bulut kaydı deneniyor. ":"Could not create a device backup; attempting cloud save. ","Çalışma alanı kaydedilemedi. Tarayıcı depolama alanı dolu olabilir: ":"Workspace could not be saved. Browser storage may be full: ","Sohbet bu cihazda yedeklendi; buluta kaydedilemedi: ":"Chat was backed up on this device but could not be saved to the cloud: ","Sohbet buluta kaydedildi; cihaz yedeği oluşturulamadı: ":"Chat was saved to the cloud but a device backup could not be created: ","Sohbet ne buluta ne de cihaz yedeğine kaydedilebildi. Bulut: ":"Chat could not be saved to the cloud or device backup. Cloud: "};
  const authMessageTranslations = {
    "Güvenlik doğrulaması yüklenemedi. Sayfayı yenileyip tekrar deneyin.":"The security check could not be loaded. Refresh the page and try again.",
    "Güvenlik doğrulaması tamamlandı.":"Security check completed.",
    "Güvenlik doğrulamasının süresi doldu. Lütfen yeniden doğrulayın.":"The security check expired. Please verify again.",
    "Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.":"Security verification failed. Please try again.",
    "Supabase kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.":"The Supabase library could not be loaded. Check your internet connection.",
    "SMS sağlayıcısına ulaşılamıyor. SMS ile kurtarma şu anda kullanılamıyor; e-posta yöntemini deneyin.":"The SMS provider is unavailable. Phone-based recovery is temporarily unavailable; use email recovery.",
    "İşlem uygunsa, şifre yenileme bağlantısı kayıtlı e-posta adresinize gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.":"If the account is eligible, a password reset link has been sent to its registered email address. Check your inbox and spam folder.",
    "SMS isteği gönderildi. Telefonun hesabınıza doğrulanmış olarak bağlı ve SMS sağlayıcısının etkin olması gerekir.":"The SMS request was sent. Your phone must be verified on the account and the SMS provider must be enabled.",
    "Şifreniz başarıyla yenilendi.":"Your password has been reset successfully.",
    "Telefon doğrulandı ve şifreniz yenilendi.":"Your phone was verified and your password was reset.",
    "Şifre kurtarma tamamlanamadı.":"Password recovery could not be completed.",
    "Önce SMS kodu istemelisiniz.":"You must request an SMS code first.",
    "SMS doğrulama kodunu girin.":"Enter the SMS verification code.",
    "Telefonu +90 5XX XXX XX XX biçiminde girin.":"Enter your phone number in the format +90 5XX XXX XX XX.",
    "Kayıtlı e-posta adresinizi girin.":"Enter your registered email address.",
    "Supabase bağlantısı henüz hazır değil. Sayfayı yenileyin.":"The Supabase connection is not ready yet. Refresh the page.",
    "İşlem tamamlanamadı.":"The operation could not be completed.",
    "İşleniyor…":"Processing…",
    "Tarayıcı güvenli şifre kontrolünü desteklemiyor. Güncel bir tarayıcı kullanın.":"Your browser does not support secure password checks. Use an up-to-date browser.",
    "Şifre güvenlik servisine şu anda ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.":"The password security service is temporarily unavailable. Please try again shortly.",
    "Yeni hesap şifresi en az 12 karakter olmalıdır.":"A new account password must contain at least 12 characters.",
    "Şifreniz en az bir büyük harf, küçük harf, rakam ve sembol içermelidir.":"Your password must include at least one uppercase letter, one lowercase letter, one number and one symbol.",
    "Bu şifre daha önce veri ihlallerinde görülmüş. Lütfen tamamen farklı bir şifre seçin.":"This password has appeared in known data breaches. Please choose a completely different password."
  };
  window.albiduTranslateMessage = message => {
    if (typeof message !== "string") return message;
    if (message === "Unable to get SMS provider") {
      return getLanguage() === "en"
        ? "The SMS provider is unavailable. Phone-based recovery is temporarily unavailable; use email recovery."
        : "SMS sağlayıcısına ulaşılamıyor. SMS ile kurtarma şu anda kullanılamıyor; e-posta yöntemini deneyin.";
    }
    if (getLanguage() === "en") {
      if (authMessageTranslations[message]) return authMessageTranslations[message];
      if (uiMessageTranslations[message]) return uiMessageTranslations[message];
      for (const [original, translated] of Object.entries(uiMessageTranslations)) {
        if (original.endsWith(": ") && message.startsWith(original)) return translated + message.slice(original.length);
      }
      if (message.startsWith("Supabase bağlantısı başlatılamadı: ")) {
        return "Could not initialize the Supabase connection: " + message.slice("Supabase bağlantısı başlatılamadı: ".length);
      }
      return message;
    }
    const original = Object.entries(authMessageTranslations).find(([, translated]) => translated === message)?.[0];
    if (original) return original;
    const uiOriginal = Object.entries(uiMessageTranslations).find(([, translated]) => translated === message)?.[0];
    if (uiOriginal) return uiOriginal;
    for (const [originalPrefix, translatedPrefix] of Object.entries(uiMessageTranslations)) {
      if (translatedPrefix.endsWith(": ") && message.startsWith(translatedPrefix)) return originalPrefix + message.slice(translatedPrefix.length);
    }
    if (message.startsWith("Could not initialize the Supabase connection: ")) {
      return "Supabase bağlantısı başlatılamadı: " + message.slice("Could not initialize the Supabase connection: ".length);
    }
    return message;
  };

  const workspaceTranslations = {"tr":{"Projeler":"Projeler","Kitaplığımız":"Kitaplığımız","Code":"Code","AI Studio":"AI Studio","Data Studio":"Data Studio","Keşfet":"Keşfet","Eklentiler":"Eklentiler","Sabitlenmiş":"Sabitlenmiş","Projelerini oluştur, açıklamalarını düzenle ve bu tarayıcıda sakla.":"Projelerini oluştur, açıklamalarını düzenle ve bu tarayıcıda sakla.","Proje açıklaması ve hedefleri…":"Proje açıklaması ve hedefleri…","Proje oluştur":"Proje oluştur","Notlarını, metinlerini ve çalışma materyallerini kaydet.":"Notlarını, metinlerini ve çalışma materyallerini kaydet.","Kaydetmek istediğin metin veya not…":"Kaydetmek istediğin metin veya not…","Kitaplığa kaydet":"Kitaplığa kaydet","Kod parçacıklarını oluştur, düzenle, kopyala ve sakla. Yapay zekâ destekli kod geliştirme için aktif Prime aboneliği gerekir.":"Kod parçacıklarını oluştur, düzenle, kopyala ve sakla. Yapay zekâ destekli kod geliştirme için aktif Prime aboneliği gerekir.","Kodunu buraya yaz…":"Kodunu buraya yaz…","Kod parçasını kaydet":"Kod parçasını kaydet","HTML, CSS ve JavaScript projeleri oluştur, güvenli önizlemede çalıştır ve dışa aktar.":"HTML, CSS ve JavaScript projeleri oluştur, güvenli önizlemede çalıştır ve dışa aktar.","Kendi özel AI asistan profillerini oluştur ve sohbetlerinde kullan.":"Kendi özel AI asistan profillerini oluştur ve sohbetlerinde kullan.","Asistanın rolünü, uzmanlık alanını, çalışma biçimini ve sınırlarını yaz…":"Asistanın rolünü, uzmanlık alanını, çalışma biçimini ve sınırlarını yaz…","Asistanı kaydet":"Asistanı kaydet","CSV ve JSON verilerinden grafikler oluştur, kaydet ve dışa aktar.":"CSV ve JSON verilerinden grafikler oluştur, kaydet ve dışa aktar.","AlBiDu Data Studio":"AlBiDu Data Studio","CSV veya JSON verini yükle; sütunları seç; sütun, çizgi veya pasta grafik oluştur ve hesabına kaydet.":"CSV veya JSON verini yükle; sütunları seç; sütun, çizgi veya pasta grafik oluştur ve hesabına kaydet.","Grafik adı":"Grafik adı","Yeni veri grafiği":"Yeni veri grafiği","CSV / JSON dosyası":"CSV / JSON dosyası","Veri":"Veri","Grafik türü":"Grafik türü","Sütun":"Sütun","Çizgi":"Çizgi","Pasta":"Pasta","Etiket sütunu":"Etiket sütunu","Değer sütunu":"Değer sütunu","Grafik oluştur":"Grafik oluştur","Grafiği kaydet":"Grafiği kaydet","Örnek veri yükleniyor…":"Örnek veri yükleniyor…","Dosya 90 KB sınırını aşıyor.":"Dosya 90 KB sınırını aşıyor.","Grafik hesabınıza buluta kaydedildi.":"Grafik hesabınıza buluta kaydedildi.","Üretim hazırlığı":"Üretim hazırlığı","Sistem özelliklerinin gerçek yapılandırma durumunu ve dış servis engellerini gösterir.":"Sistem özelliklerinin gerçek yapılandırma durumunu ve dış servis engellerini gösterir.","Hazır":"Hazır","Yapılandırma gerekli":"Yapılandırma gerekli","Harici sağlayıcı sınırı":"Harici sağlayıcı sınırı","Dış servis ayarına bağlı":"Dış servis ayarına bağlı","Panelde kontrol":"Panelde kontrol","Henüz geliştirilmedi":"Henüz geliştirilmedi","Güvenlik nedeniyle kapalı":"Güvenlik nedeniyle kapalı","Hazırlık durumu alınamadı":"Hazırlık durumu alınamadı","Kaydedilmiş veri grafiği · Düzenle ile grafiği yeniden aç.":"Kaydedilmiş veri grafiği · Düzenle ile grafiği yeniden aç.","HTML, CSS ve JavaScript ile web siteleri ve tarayıcı uygulamaları oluştur; güvenli önizlemede çalıştır ve HTML olarak dışa aktar.":"HTML, CSS ve JavaScript ile web siteleri ve tarayıcı uygulamaları oluştur; güvenli önizlemede çalıştır ve HTML olarak dışa aktar.","Başlangıç şablonu":"Başlangıç şablonu","Kurumsal tanıtım sitesi":"Kurumsal tanıtım sitesi","Görev takip uygulaması":"Görev takip uygulaması","Hesap makinesi":"Hesap makinesi","Satış panosu":"Satış panosu","Şablonu yükle":"Şablonu yükle","Şablon yüklendi.":"Şablon yüklendi.","Bu alan, mevcut AlBiDu AI modelini kendi rol ve talimatlarınla özelleştirir. Kendi modelini eğitmez veya ayrı bir model barındırmaz. Güvenlik, gizlilik ve kaynak doğrulama kuralları her zaman önceliklidir.":"Bu alan, mevcut AlBiDu AI modelini kendi rol ve talimatlarınla özelleştirir. Kendi modelini eğitmez veya ayrı bir model barındırmaz. Güvenlik, gizlilik ve kaynak doğrulama kuralları her zaman önceliklidir.","Etkin asistan":"Etkin asistan","Asistanı etkinleştir":"Asistanı etkinleştir","Asistanı etkinleştirmek için giriş yapın.":"Asistanı etkinleştirmek için giriş yapın.","Asistan ayarları kaydedilemedi.":"Asistan ayarları kaydedilemedi."," asistanı sohbetlerin için etkinleştirildi.":" asistanı sohbetlerin için etkinleştirildi.","AlBiDu AI için hazır kullanım örnekleri.":"AlBiDu AI için hazır kullanım örnekleri.","Harici eklenti bağlantıları henüz yapılandırılmadı. Çalışmayan bağlantı varmış gibi gösterilmiyor.":"Harici eklenti bağlantıları henüz yapılandırılmadı. Çalışmayan bağlantı varmış gibi gösterilmiyor.","Sabitlenen içerikler için sohbet sabitleme özelliği henüz etkin değil.":"Sabitlenen içerikler için sohbet sabitleme özelliği henüz etkin değil.","Daha sonra hızlıca ulaşmak istediğin sohbetler.":"Daha sonra hızlıca ulaşmak istediğin sohbetler.","Henüz sabitlenmiş sohbet yok.":"Henüz sabitlenmiş sohbet yok.","Henüz kayıtlı sohbet yok.":"Henüz kayıtlı sohbet yok.","Yeni sohbet":"Yeni sohbet","Sohbeti aç":"Sohbeti aç","Sabitlemeyi kaldır":"Sabitlemeyi kaldır","Sabitle":"Sabitle","Sohbet sabitlemesi kaldırıldı.":"Sohbet sabitlemesi kaldırıldı.","Sohbet sabitlendi.":"Sohbet sabitlendi.","AlBiDu AI ile deneyebileceğin örnek komutlar:":"AlBiDu AI ile deneyebileceğin örnek komutlar:","Araştırma":"Araştırma","Bir konuyu güncel kaynaklarla araştır ve kaynakları karşılaştır.":"Bir konuyu güncel kaynaklarla araştır ve kaynakları karşılaştır.","Dosya analizi":"Dosya analizi","Bir PDF veya Word belgesi yükle, özetle ve önemli maddeleri çıkar.":"Bir PDF veya Word belgesi yükle, özetle ve önemli maddeleri çıkar.","İş planı":"İş planı","Bir hedef için adımlar, takvim ve başarı ölçütleri oluştur.":"Bir hedef için adımlar, takvim ve başarı ölçütleri oluştur.","Kod yardımı":"Kod yardımı","Kodumu incele, hataları bul ve düzeltilmiş sürümü açıkla.":"Kodumu incele, hataları bul ve düzeltilmiş sürümü açıkla.","Sohbette kullan":"Sohbette kullan","Şu anda bu hesapta etkin bir eklenti sağlayıcısı bağlantısı bulunmuyor. Harici hesap izni veya servis bağlantısı olmadan eklenti çalıştırılamaz.":"Şu anda bu hesapta etkin bir eklenti sağlayıcısı bağlantısı bulunmuyor. Harici hesap izni veya servis bağlantısı olmadan eklenti çalıştırılamaz.","Çalışma alanı":"Çalışma alanı","Başlık / ad":"Başlık / ad","Başlık":"Başlık","İçerik":"İçerik","Saklama: Bu tarayıcı ve bu kullanıcı hesabı. Henüz bulut senkronizasyonu yoktur.":"Saklama: Bu tarayıcı ve bu kullanıcı hesabı. Henüz bulut senkronizasyonu yoktur.","Henüz kayıt yok. Yukarıdaki alanı kullanarak ilk kaydını oluştur.":"Henüz kayıt yok. Yukarıdaki alanı kullanarak ilk kaydını oluştur.","İçerik yok.":"İçerik yok.","Düzenle":"Düzenle","Sil":"Sil","Kopyala":"Kopyala","Değişiklikleri kaydet":"Değişiklikleri kaydet","Bu kayıt silinsin mi?":"Bu kayıt silinsin mi?","İçerik panoya kopyalandı.":"İçerik panoya kopyalandı.","Panoya kopyalama desteklenmiyor.":"Panoya kopyalama desteklenmiyor.","AlBiDu Code · Prime etkin":"AlBiDu Code · Prime etkin","AlBiDu Code · Prime gerekli":"AlBiDu Code · Prime gerekli","Kod üretme, açıklama ve hata ayıklama isteklerini güvenli Code çalışma akışına gönderebilirsin.":"Kod üretme, açıklama ve hata ayıklama isteklerini güvenli Code çalışma akışına gönderebilirsin.","Yapay zekâ destekli kod üretme ve inceleme Prime özelliğidir. Abonelik/ödeme bağlantısı henüz etkinleştirilmedi; bu ekrandan ücret alınmaz.":"Yapay zekâ destekli kod üretme ve inceleme Prime özelliğidir. Abonelik/ödeme bağlantısı henüz etkinleştirilmedi; bu ekrandan ücret alınmaz.","Prime ile AI kod yardımı":"Prime ile AI kod yardımı","Prime planını görüntüle":"Prime planını görüntüle","Prime aboneliği henüz satın alınabilir durumda değil. Ödeme altyapısı doğrulanmadan ücret alınmayacak.":"Prime aboneliği henüz satın alınabilir durumda değil. Ödeme altyapısı doğrulanmadan ücret alınmayacak.","Önce kodunu veya yapmak istediğin işi yaz.":"Önce kodunu veya yapmak istediğin işi yaz.","Prime Code isteği hazırlanıyor…":"Prime Code isteği hazırlanıyor…","Sohbetler ve görevler":"Sohbetler ve görevler"},"en":{"Projeler":"Projects","Kitaplığımız":"Library","Code":"Code","Keşfet":"Explore","Eklentiler":"Plugins","Sabitlenmiş":"Pinned","Projelerini oluştur, açıklamalarını düzenle ve bu tarayıcıda sakla.":"Create projects, edit their descriptions and keep them in this browser.","Proje açıklaması ve hedefleri…":"Project description and goals…","Proje oluştur":"Create project","Notlarını, metinlerini ve çalışma materyallerini kaydet.":"Save your notes, texts and working materials.","Kaydetmek istediğin metin veya not…":"Text or note to save…","Kitaplığa kaydet":"Save to library","Kod parçacıklarını oluştur, düzenle, kopyala ve sakla. Yapay zekâ destekli kod geliştirme için aktif Prime aboneliği gerekir.":"Create, edit, copy and save code snippets. An active Prime subscription is required for AI-assisted coding.","Kodunu buraya yaz…":"Write your code here…","Kod parçasını kaydet":"Save code snippet","HTML, CSS ve JavaScript projeleri oluştur, güvenli önizlemede çalıştır ve dışa aktar.":"Create HTML, CSS and JavaScript projects, run them in a secure preview and export them.","Kendi özel AI asistan profillerini oluştur ve sohbetlerinde kullan.":"Create custom AI assistant profiles and use them in your chats.","Asistanın rolünü, uzmanlık alanını, çalışma biçimini ve sınırlarını yaz…":"Describe the assistant role, expertise, working style and boundaries…","Asistanı kaydet":"Save assistant","CSV ve JSON verilerinden grafikler oluştur, kaydet ve dışa aktar.":"Create, save and export charts from CSV and JSON data.","AlBiDu Data Studio":"AlBiDu Data Studio","CSV veya JSON verini yükle; sütunları seç; sütun, çizgi veya pasta grafik oluştur ve hesabına kaydet.":"Upload CSV or JSON data, choose columns, create a bar, line or pie chart, and save it to your account.","Grafik adı":"Chart name","Yeni veri grafiği":"New data chart","CSV / JSON dosyası":"CSV / JSON file","Veri":"Data","Grafik türü":"Chart type","Sütun":"Bar","Çizgi":"Line","Pasta":"Pie","Etiket sütunu":"Label column","Değer sütunu":"Value column","Grafik oluştur":"Create chart","Grafiği kaydet":"Save chart","Örnek veri yükleniyor…":"Loading sample data…","Dosya 90 KB sınırını aşıyor.":"File exceeds the 90 KB limit.","Grafik hesabınıza buluta kaydedildi.":"Chart saved to your account cloud workspace.","Üretim hazırlığı":"Production readiness","Sistem özelliklerinin gerçek yapılandırma durumunu ve dış servis engellerini gösterir.":"Shows actual feature configuration and external service blockers.","Hazır":"Ready","Yapılandırma gerekli":"Configuration required","Harici sağlayıcı sınırı":"External provider limit","Dış servis ayarına bağlı":"Depends on external service settings","Panelde kontrol":"Check in dashboard","Henüz geliştirilmedi":"Not implemented yet","Güvenlik nedeniyle kapalı":"Disabled for security","Hazırlık durumu alınamadı":"Could not load readiness status","Kaydedilmiş veri grafiği · Düzenle ile grafiği yeniden aç.":"Saved data chart · Select Edit to reopen the chart.","HTML, CSS ve JavaScript ile web siteleri ve tarayıcı uygulamaları oluştur; güvenli önizlemede çalıştır ve HTML olarak dışa aktar.":"Build websites and browser apps with HTML, CSS and JavaScript; preview them safely and export as HTML.","Başlangıç şablonu":"Starter template","Kurumsal tanıtım sitesi":"Business landing page","Görev takip uygulaması":"Task tracker app","Hesap makinesi":"Calculator","Satış panosu":"Sales dashboard","Şablonu yükle":"Load template","Şablon yüklendi.":"Template loaded.","Bu alan, mevcut AlBiDu AI modelini kendi rol ve talimatlarınla özelleştirir. Kendi modelini eğitmez veya ayrı bir model barındırmaz. Güvenlik, gizlilik ve kaynak doğrulama kuralları her zaman önceliklidir.":"Customize the existing AlBiDu AI model with your role and instructions. This does not train or separately host a model. Security, privacy and source-verification rules always take priority.","Etkin asistan":"Active assistant","Asistanı etkinleştir":"Activate assistant","Asistanı etkinleştirmek için giriş yapın.":"Sign in to activate an assistant.","Asistan ayarları kaydedilemedi.":"Assistant settings could not be saved."," asistanı sohbetlerin için etkinleştirildi.":" assistant is now active in your chats.","AlBiDu AI için hazır kullanım örnekleri.":"Ready-to-use examples for AlBiDu AI.","Harici eklenti bağlantıları henüz yapılandırılmadı. Çalışmayan bağlantı varmış gibi gösterilmiyor.":"External plugin connections have not been configured yet. Unavailable connections are not presented as working.","Sabitlenen içerikler için sohbet sabitleme özelliği henüz etkin değil.":"Chat pinning is not enabled yet.","Daha sonra hızlıca ulaşmak istediğin sohbetler.":"Chats you want to access quickly later.","Henüz sabitlenmiş sohbet yok.":"No pinned chats yet.","Henüz kayıtlı sohbet yok.":"No saved chats yet.","Yeni sohbet":"New chat","Sohbeti aç":"Open chat","Sabitlemeyi kaldır":"Unpin","Sabitle":"Pin","Sohbet sabitlemesi kaldırıldı.":"Chat unpinned.","Sohbet sabitlendi.":"Chat pinned.","AlBiDu AI ile deneyebileceğin örnek komutlar:":"Example prompts to try with AlBiDu AI:","Araştırma":"Research","Bir konuyu güncel kaynaklarla araştır ve kaynakları karşılaştır.":"Research a topic using current sources and compare them.","Dosya analizi":"File analysis","Bir PDF veya Word belgesi yükle, özetle ve önemli maddeleri çıkar.":"Upload a PDF or Word document, summarize it and extract key points.","İş planı":"Business plan","Bir hedef için adımlar, takvim ve başarı ölçütleri oluştur.":"Create steps, a timeline and success measures for a goal.","Kod yardımı":"Coding help","Kodumu incele, hataları bul ve düzeltilmiş sürümü açıkla.":"Review my code, find errors and explain the corrected version.","Sohbette kullan":"Use in chat","Şu anda bu hesapta etkin bir eklenti sağlayıcısı bağlantısı bulunmuyor. Harici hesap izni veya servis bağlantısı olmadan eklenti çalıştırılamaz.":"No plugin provider is connected to this account. Plugins cannot run without an external account authorization or service connection.","Çalışma alanı":"Workspace","Başlık / ad":"Title / name","Başlık":"Title","İçerik":"Content","Saklama: Bu tarayıcı ve bu kullanıcı hesabı. Henüz bulut senkronizasyonu yoktur.":"Storage: this browser and this user account. Cloud sync is not available yet.","Henüz kayıt yok. Yukarıdaki alanı kullanarak ilk kaydını oluştur.":"No records yet. Use the form above to create your first one.","İçerik yok.":"No content.","Düzenle":"Edit","Sil":"Delete","Kopyala":"Copy","Değişiklikleri kaydet":"Save changes","Bu kayıt silinsin mi?":"Delete this record?","İçerik panoya kopyalandı.":"Content copied to clipboard.","Panoya kopyalama desteklenmiyor.":"Clipboard copying is not supported.","AlBiDu Code · Prime etkin":"AlBiDu Code · Prime active","AlBiDu Code · Prime gerekli":"AlBiDu Code · Prime required","Kod üretme, açıklama ve hata ayıklama isteklerini güvenli Code çalışma akışına gönderebilirsin.":"You can send code generation, explanation and debugging requests to the secure Code workflow.","Yapay zekâ destekli kod üretme ve inceleme Prime özelliğidir. Abonelik/ödeme bağlantısı henüz etkinleştirilmedi; bu ekrandan ücret alınmaz.":"AI-assisted code generation and review are Prime features. Subscription and payment are not enabled yet; no charge is made from this screen.","Prime ile AI kod yardımı":"AI coding help with Prime","Prime planını görüntüle":"View Prime plans","Prime aboneliği henüz satın alınabilir durumda değil. Ödeme altyapısı doğrulanmadan ücret alınmayacak.":"Prime is not available for purchase yet. No charge will be made until the payment infrastructure is verified.","Önce kodunu veya yapmak istediğin işi yaz.":"Enter your code or describe the task first.","Prime Code isteği hazırlanıyor…":"Preparing your Prime Code request…","Sohbetler ve görevler":"Chats and tasks"}};
  const taskTranslations = {"tr":{"Sohbetler ve görevler":"Sohbetler ve görevler","Hatırlatmalarını ve yapılacak işlerini hesabında sakla. Zamanı gelen hatırlatmalar uygulama içi bildirim kutusuna düşer.":"Hatırlatmalarını ve yapılacak işlerini hesabında sakla. Zamanı gelen hatırlatmalar uygulama içi bildirim kutusuna düşer.","Yeni görev / hatırlatma":"Yeni görev / hatırlatma","Hatırlatma":"Hatırlatma","Görev":"Görev","Açıklama / not (isteğe bağlı)":"Açıklama / not (isteğe bağlı)","Olay / son tarih":"Olay / son tarih","Bildirim zamanı (hatırlatmalar için)":"Bildirim zamanı (hatırlatmalar için)","Tek seferlik":"Tek seferlik","Her yıl":"Her yıl","Her ay":"Her ay","Her hafta":"Her hafta","Her gün":"Her gün","Kaç gün önce?":"Kaç gün önce?","Kaydet":"Kaydet","Bildirimler":"Bildirimler","Yükleniyor…":"Yükleniyor…","Aktif görevler ve hatırlatmalar":"Aktif görevler ve hatırlatmalar","Görev kotası yükleniyor…":"Görev kotası yükleniyor…","Bildirimleri görmek için giriş yapmalısın.":"Bildirimleri görmek için giriş yapmalısın.","Görevleri görmek için giriş yapmalısın.":"Görevleri görmek için giriş yapmalısın.","Yönetici hesabı: limitsiz aktif görev.":"Yönetici hesabı: limitsiz aktif görev.","Görev kotası şu anda okunamıyor.":"Görev kotası şu anda okunamıyor.","Bildirimler yüklenemedi":"Bildirimler yüklenemedi","Henüz bildirim yok. Zamanı gelen hatırlatmalar burada görünecek.":"Henüz bildirim yok. Zamanı gelen hatırlatmalar burada görünecek.","Okundu":"Okundu","Yeni":"Yeni","Okundu işaretle":"Okundu işaretle","Bildirim güncellenemedi":"Bildirim güncellenemedi","Henüz aktif görev veya hatırlatma yok.":"Henüz aktif görev veya hatırlatma yok.","Tarih yok":"Tarih yok","Zamanlanmadı":"Zamanlanmadı","Olay / son tarih: ":"Olay / son tarih: ","Sonraki bildirim: ":"Sonraki bildirim: ","Tekrar: ":"Tekrar: ","Tamamlandı":"Tamamlandı","İptal et":"İptal et","Görev güncellenemedi":"Görev güncellenemedi","Görev iptal edilemedi":"Görev iptal edilemedi","Hatırlatma için olay tarihi ve saati gerekli.":"Hatırlatma için olay tarihi ve saati gerekli.","Bildirim zamanı olay tarihinden sonra olamaz.":"Bildirim zamanı olay tarihinden sonra olamaz.","Bildirim zamanı geçmiş olamaz.":"Bildirim zamanı geçmiş olamaz.","Aynı anda en fazla 3 aktif görev oluşturabilirsin. Yeni görev için mevcut görevlerinden birini tamamla veya iptal et.":"Aynı anda en fazla 3 aktif görev oluşturabilirsin. Yeni görev için mevcut görevlerinden birini tamamla veya iptal et.","Kayıt başarısız":"Kayıt başarısız","kaydedildi":"kaydedildi"},"en":{"Sohbetler ve görevler":"Chats and tasks","Hatırlatmalarını ve yapılacak işlerini hesabında sakla. Zamanı gelen hatırlatmalar uygulama içi bildirim kutusuna düşer.":"Save reminders and to-dos to your account. Due reminders appear in your in-app notification inbox.","Yeni görev / hatırlatma":"New task / reminder","Hatırlatma":"Reminder","Görev":"Task","Açıklama / not (isteğe bağlı)":"Description / note (optional)","Olay / son tarih":"Event / due date","Bildirim zamanı (hatırlatmalar için)":"Notification time (for reminders)","Tek seferlik":"One-time","Her yıl":"Every year","Her ay":"Every month","Her hafta":"Every week","Her gün":"Every day","Kaç gün önce?":"How many days before?","Kaydet":"Save","Bildirimler":"Notifications","Yükleniyor…":"Loading…","Aktif görevler ve hatırlatmalar":"Active tasks and reminders","Görev kotası yükleniyor…":"Loading task quota…","Bildirimleri görmek için giriş yapmalısın.":"Log in to view notifications.","Görevleri görmek için giriş yapmalısın.":"Log in to view tasks.","Yönetici hesabı: limitsiz aktif görev.":"Admin account: unlimited active tasks.","Görev kotası şu anda okunamıyor.":"Task quota cannot be read right now.","Bildirimler yüklenemedi":"Notifications could not be loaded","Henüz bildirim yok. Zamanı gelen hatırlatmalar burada görünecek.":"No notifications yet. Due reminders will appear here.","Okundu":"Read","Yeni":"New","Okundu işaretle":"Mark as read","Bildirim güncellenemedi":"Notification could not be updated","Henüz aktif görev veya hatırlatma yok.":"No active tasks or reminders yet.","Tarih yok":"No date","Zamanlanmadı":"Not scheduled","Olay / son tarih: ":"Event / due date: ","Sonraki bildirim: ":"Next notification: ","Tekrar: ":"Repeat: ","Tamamlandı":"Completed","İptal et":"Cancel","Görev güncellenemedi":"Task could not be updated","Görev iptal edilemedi":"Task could not be cancelled","Hatırlatma için olay tarihi ve saati gerekli.":"An event date and time are required for a reminder.","Bildirim zamanı olay tarihinden sonra olamaz.":"The notification time cannot be later than the event time.","Bildirim zamanı geçmiş olamaz.":"The notification time cannot be in the past.","Aynı anda en fazla 3 aktif görev oluşturabilirsin. Yeni görev için mevcut görevlerinden birini tamamla veya iptal et.":"You can have up to 3 active tasks at a time. Complete or cancel an existing task before creating another.","Kayıt başarısız":"Save failed","kaydedildi":"saved"}};
  const adminTranslations = {"tr":{"Yönetim Paneli":"Yönetim Paneli","Üyeler, sohbetler ve kullanım özeti.":"Üyeler, sohbetler ve kullanım özeti.","Verileri yenile":"Verileri yenile","Kayıtlı üyeler":"Kayıtlı üyeler","Son konuşmalar":"Son konuşmalar","Konuşma inceleme":"Konuşma inceleme","İncelemek için bir konuşma seçin. Her görüntüleme denetim kaydına yazılır.":"İncelemek için bir konuşma seçin. Her görüntüleme denetim kaydına yazılır.","Yönetim verileri alınamadı":"Yönetim verileri alınamadı","Yönetim servisi yanıt vermedi.":"Yönetim servisi yanıt vermedi.","Toplam üye":"Toplam üye","Son 24 saatte aktif":"Son 24 saatte aktif","Toplam sohbet":"Toplam sohbet","Toplam mesaj":"Toplam mesaj","Henüz kayıtlı üye bulunmuyor.":"Henüz kayıtlı üye bulunmuyor.","E-posta yok":"E-posta yok","Sohbet: ":"Sohbet: ","Mesaj: ":"Mesaj: ","Son giriş: ":"Son giriş: ","Henüz giriş yok":"Henüz giriş yok","Henüz kayıtlı konuşma bulunmuyor.":"Henüz kayıtlı konuşma bulunmuyor.","Üye":"Üye","mesaj":"mesaj","İncele":"İncele","Açılıyor…":"Açılıyor…","Konuşma açılamadı":"Konuşma açılamadı","Bu işlem yalnızca yönetici hesabına açıktır.":"Bu işlem yalnızca yönetici hesabına açıktır.","Konuşma inceleme alanı bulunamadı.":"Konuşma inceleme alanı bulunamadı.","Konuşma yükleniyor…":"Konuşma yükleniyor…","Üye: ":"Üye: ","Başlık: ":"Başlık: ","Tarih: ":"Tarih: ","Mesaj sayısı: ":"Mesaj sayısı: ","KULLANICI":"KULLANICI","Ekler: ":"Ekler: ","Dosya eki":"Dosya eki","[Mesaj içeriği boş]":"[Mesaj içeriği boş]","Bu konuşmada görüntülenecek mesaj bulunamadı.":"Bu konuşmada görüntülenecek mesaj bulunamadı."},"en":{"Yönetim Paneli":"Admin dashboard","Üyeler, sohbetler ve kullanım özeti.":"Members, chats and usage overview.","Verileri yenile":"Refresh data","Kayıtlı üyeler":"Registered members","Son konuşmalar":"Recent conversations","Konuşma inceleme":"Conversation review","İncelemek için bir konuşma seçin. Her görüntüleme denetim kaydına yazılır.":"Select a conversation to inspect. Each view is recorded in the audit log.","Yönetim verileri alınamadı":"Could not retrieve admin data","Yönetim servisi yanıt vermedi.":"The admin service did not respond.","Toplam üye":"Total members","Son 24 saatte aktif":"Active in the last 24 hours","Toplam sohbet":"Total chats","Toplam mesaj":"Total messages","Henüz kayıtlı üye bulunmuyor.":"No registered members yet.","E-posta yok":"No email","Sohbet: ":"Chats: ","Mesaj: ":"Messages: ","Son giriş: ":"Last sign-in: ","Henüz giriş yok":"Never signed in","Henüz kayıtlı konuşma bulunmuyor.":"No saved conversations yet.","Üye":"Member","mesaj":"messages","İncele":"Review","Açılıyor…":"Opening…","Konuşma açılamadı":"Could not open conversation","Bu işlem yalnızca yönetici hesabına açıktır.":"This action is available to admin accounts only.","Konuşma inceleme alanı bulunamadı.":"Conversation review area was not found.","Konuşma yükleniyor…":"Loading conversation…","Üye: ":"Member: ","Başlık: ":"Title: ","Tarih: ":"Date: ","Mesaj sayısı: ":"Message count: ","KULLANICI":"USER","Ekler: ":"Attachments: ","Dosya eki":"File attachment","[Mesaj içeriği boş]":"[Message content is empty]","Bu konuşmada görüntülenecek mesaj bulunamadı.":"No messages to display in this conversation."}};
  window.albiduI18nText = key => workspaceTranslations[getLanguage()]?.[key] ?? taskTranslations[getLanguage()]?.[key] ?? adminTranslations[getLanguage()]?.[key] ?? key;
  window.albiduI18nApply=apply;
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
})();