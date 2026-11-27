(function () {
  const I = window.Imza;
  const D = I.defaults;
  const R = I.render;
  const { h, icon, button, iconButton, toast, modal, confirm } = I.ui;
  const api = window.imzaAPI;
  const isWin = api.platform === 'win32';
  const isMac = api.platform === 'darwin';
  const FILE_TYPE = 'imza-studyosu';

  const state = {
    signatures: [],
    presets: [],
    settings: { activeId: null, previewWidth: 'desktop', previewTheme: 'light', tab: 'info' },
  };

  const $ = (id) => document.getElementById(id);
  const active = () => state.signatures.find((s) => s.id === state.settings.activeId) || state.signatures[0];

  let saveTimer = null;
  let saving = Promise.resolve();
  function setSaveState(text, cls = '') {
    const el = $('saveState');
    el.textContent = text;
    el.className = `save-state ${cls}`;
  }
  function scheduleSave(delay = 450) {
    setSaveState('Kaydediliyor…', 'pending');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, delay);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    const snapshot = { version: 1, signatures: state.signatures, presets: state.presets, settings: state.settings };
    saving = saving
      .then(() => api.saveState(snapshot))
      .then(() => setSaveState('Tüm değişiklikler kaydedildi', 'ok'))
      .catch((e) => {
        setSaveState('Kaydedilemedi!', 'error');
        toast('Kaydetme hatası: ' + e.message, { type: 'error' });
      });
    return saving;
  }

  const SAMPLE_BODY =
    'Merhaba Hamza Bey,<br><br>Bugünkü görüşmemiz için teşekkür ederim. Konuştuğumuz teklifin ayrıntılarını ekte bulabilirsiniz; ' +
    'sorularınız için her zaman ulaşabilirsiniz.<br><br>İyi çalışmalar dilerim,';

  function previewDoc(sigHtml, { dark = false, scale = 1, bare = false } = {}) {
    const bg = dark ? '#1f2125' : '#ffffff';
    const fg = dark ? '#e5e7eb' : '#1f2937';
    return (
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
      `html,body{margin:0;background:${bg};}body{padding:${bare ? '18px' : '24px 28px 40px'};font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.55;color:${fg};` +
      (scale !== 1 ? `zoom:${scale};` : '') +
      '}a{pointer-events:none;cursor:default}.msg{margin-bottom:22px}' +
      '</style></head><body>' +
      (bare ? '' : `<div class="msg">${SAMPLE_BODY}</div>`) +
      sigHtml +
      '</body></html>'
    );
  }

  let renderSeq = 0;
  let previewTimer = null;
  let lastBuild = null;
  function schedulePreview(delay = 90) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, delay);
  }
  async function renderPreview() {
    const sig = active();
    if (!sig) return;
    const seq = ++renderSeq;
    try {
      const out = await R.build(sig, { mode: 'embed' });
      if (seq !== renderSeq) return;
      lastBuild = out;
      $('previewFrame').srcdoc = previewDoc(out.html, { dark: state.settings.previewTheme === 'dark' });
      const warn = $('pvWarnings');
      warn.replaceChildren(...out.warnings.map((w) => h('div', { class: 'pv-warn' }, icon('triangle-alert', 14), h('span', { text: w }))));
    } catch (e) {
      console.error(e);
      toast('Önizleme oluşturulamadı: ' + e.message, { type: 'error' });
    }
  }

  function applyPreviewMode() {
    const { previewWidth, previewTheme } = state.settings;
    $('mailWindow').classList.toggle('mobile', previewWidth === 'mobile');
    $('mailWindow').classList.toggle('dark', previewTheme === 'dark');
    document.querySelectorAll('#pvWidth button').forEach((b) => b.classList.toggle('active', b.dataset.value === previewWidth));
    document.querySelectorAll('#pvTheme button').forEach((b) => b.classList.toggle('active', b.dataset.value === previewTheme));
  }

  function renderList() {
    const q = $('search').value.trim().toLocaleLowerCase('tr');
    const list = $('sigList');
    const items = state.signatures.filter((s) => {
      if (!q) return true;
      return [s.name, s.person.fullName, s.person.title, s.company.name].join(' ').toLocaleLowerCase('tr').includes(q);
    });
    $('sigCount').textContent = state.signatures.length;
    list.replaceChildren(
      ...items.map((s) => {
        const sub = [s.person.fullName, s.person.title].filter((x) => x && x.trim()).join(' · ') || 'Bilgi girilmedi';
        return h(
          'li',
          {
            class: `sig-item ${s.id === state.settings.activeId ? 'active' : ''}`,
            onClick: () => select(s.id),
          },
          h('span', { class: 'sig-dot', style: { background: s.style.primaryColor } }),
          h('span', { class: 'sig-texts' }, h('span', { class: 'sig-title', text: s.name || 'Adsız imza' }), h('span', { class: 'sig-sub', text: sub })),
          h(
            'span',
            { class: 'sig-actions' },
            iconButton('copy', { title: 'Çoğalt', onClick: (e) => (e.stopPropagation(), duplicate(s.id)) }),
            iconButton('trash-2', { title: 'Sil', cls: 'danger', onClick: (e) => (e.stopPropagation(), remove(s.id)) })
          )
        );
      })
    );
    if (!items.length) list.append(h('li', { class: 'sig-empty', text: q ? 'Eşleşen imza yok' : 'Henüz imza yok' }));
  }

  let editor;
  function mountEditor() {
    const sig = active();
    $('sigName').value = sig ? sig.name : '';
    editor.tab = state.settings.tab || 'info';
    editor.load(sig);
  }

  function onSignatureChanged() {
    schedulePreview();
    scheduleSave();
    renderListSoon();
  }
  let listTimer;
  function renderListSoon() {
    clearTimeout(listTimer);
    listTimer = setTimeout(renderList, 150);
  }

  function select(id) {
    state.settings.activeId = id;
    mountEditor();
    renderList();
    schedulePreview(0);
    scheduleSave();
  }

  function addSignature(sig, { focus = true } = {}) {
    state.signatures.unshift(sig);
    if (focus) {
      state.settings.activeId = sig.id;
      state.settings.tab = 'info';
      mountEditor();
    }
    renderList();
    schedulePreview(0);
    scheduleSave();
  }

  function duplicate(id) {
    const src = state.signatures.find((s) => s.id === id);
    if (!src) return;
    const copy = D.clone(src);
    copy.id = D.uid();
    copy.name = `${src.name} (kopya)`;
    copy.createdAt = copy.updatedAt = Date.now();
    addSignature(copy);
    toast('İmza çoğaltıldı');
  }

  async function remove(id) {
    const sig = state.signatures.find((s) => s.id === id);
    if (!sig) return;
    const ok = await confirm(`“${sig.name}” imzası kalıcı olarak silinecek.`, { title: 'İmzayı sil', okLabel: 'Sil', danger: true });
    if (!ok) return;
    state.signatures = state.signatures.filter((s) => s.id !== id);
    if (!state.signatures.length) state.signatures.push(D.sampleSignature());
    if (state.settings.activeId === id) state.settings.activeId = state.signatures[0].id;
    mountEditor();
    renderList();
    schedulePreview(0);
    scheduleSave();
    toast('İmza silindi');
  }

  async function buildFor(target, sig = active()) {
    const mode = target === 'outlook' ? 'files' : 'hosted';
    return R.build(sig, { mode });
  }

  async function copyRich() {
    const out = await buildFor('copy');
    await api.copyRich(out.html, out.text);
    toast('İmza kopyalandı. Mail programınızın imza ayarlarına yapıştırın (Ctrl/⌘ + V).');
    return out;
  }

  async function copyHtml() {
    const out = await buildFor('copy');
    await api.copyText(out.html);
    toast('HTML kodu panoya kopyalandı.');
  }

  async function copyPlain() {
    const sig = active();
    await api.copyText(R.plainText(sig));
    toast('Düz metin imza kopyalandı.');
  }

  async function saveHtml() {
    const sig = active();
    const out = await buildFor('file');
    const file = await api.saveHtml(sig.name, out.html);
    if (file) toast('HTML dosyası kaydedildi.', { action: { label: 'Göster', fn: () => api.showItem(file) } });
    return file;
  }

  async function exportAssets() {
    const sig = active();
    const out = await R.build(sig, { mode: 'embed' });
    if (!out.assets.length) {
      toast('Bu imzada dışa aktarılacak gömülü görsel yok.', { type: 'info' });
      return;
    }
    const dir = await api.exportAssets(out.assets);
    if (dir) toast(`${out.assets.length} görsel kaydedildi. Bu dosyaları web sunucunuza yükleyin.`, { action: { label: 'Göster', fn: () => api.showItem(dir) } });
  }

  async function installOutlook() {
    const sig = active();
    const out = await buildFor('outlook');
    const res = await api.outlookInstall({ name: sig.name, html: out.html, text: out.text, assets: out.assets });
    return res;
  }

  async function guard(fn) {
    try {
      return await fn();
    } catch (e) {
      console.error(e);
      toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), { type: 'error' });
      return null;
    }
  }

  const CLIENTS = [
    { id: 'gmail', name: 'Gmail', icon: 'mail' },
    { id: 'outlook-win', name: 'Outlook (Windows)', icon: 'monitor' },
    { id: 'outlook-web', name: 'Outlook Web / Yeni Outlook', icon: 'globe' },
    { id: 'outlook-mac', name: 'Outlook (Mac)', icon: 'monitor' },
    { id: 'apple', name: 'Apple Mail', icon: 'send' },
    { id: 'thunderbird', name: 'Thunderbird', icon: 'mail' },
    { id: 'mobile', name: 'Telefon', icon: 'smartphone' },
  ];

  function steps(...items) {
    return h('ol', { class: 'steps' }, items.map((t) => h('li', null, h('span', { html: t }))));
  }

  async function openAddToMail(initial) {
    const sig = active();
    const hosted = await R.build(sig, { mode: 'hosted' });
    const hasHosting = hosted.mode === 'hosted';
    const embedded = hosted.mode === 'embed' && hosted.assets.length > 0;
    const pane = h('div', { class: 'client-pane' });
    const nav = h('div', { class: 'client-nav' });
    const paste = isMac ? '⌘ + V' : 'Ctrl + V';
    const copyBtn = () => button('İmzayı kopyala', { icon: 'clipboard-copy', cls: 'primary', onClick: () => guard(copyRich) });

    const panes = {
      gmail: () => [
        hasHosting
          ? h('div', { class: 'callout ok' }, icon('badge-check', 16), h('div', { text: `Görseller ${sig.hosting.baseUrl} adresinden yüklenecek. Gmail ile uyumlu.` }))
          : embedded
            ? h(
                'div',
                { class: 'callout warn' },
                icon('triangle-alert', 16),
                h(
                  'div',
                  null,
                  h('b', { text: 'Görseller Gmail’de görünmeyebilir. ' }),
                  'Gmail, imzaya gömülü görselleri kabul etmez. Logo, fotoğraf ve ikonlar için ',
                  h('b', { text: 'Ekstra › Görsel barındırma' }),
                  ' bölümünden bir adres tanımlayın ya da görselleri URL ile ekleyin. Görselsiz bir imza için Tasarım’da etiketi “Metin etiket” yapabilirsiniz.'
                )
              )
            : h('div', { class: 'callout ok' }, icon('badge-check', 16), h('div', { text: 'Bu imza Gmail ile uyumlu.' })),
        steps(
          'Aşağıdaki <b>İmzayı kopyala</b> butonuna tıklayın.',
          'Gmail’de sağ üstteki ⚙ simgesi › <b>Tüm ayarları görün</b> › <b>Genel</b> sekmesine gidin.',
          '<b>İmza</b> bölümünde <b>+ Yeni oluştur</b>’a tıklayın, bir ad verin.',
          `Metin kutusuna tıklayıp yapıştırın (<b>${paste}</b>).`,
          '<b>İmza varsayılanları</b> kısmından yeni e-postalar ve yanıtlar için imzayı seçin, sayfanın en altından <b>Değişiklikleri kaydet</b>’e tıklayın.'
        ),
        h(
          'p',
          { class: `panel-note ${hosted.html.length > 10000 ? 'warn-text' : ''}` },
          `İmza HTML uzunluğu: ${hosted.html.length.toLocaleString('tr-TR')} karakter (Gmail sınırı 10.000).`
        ),
        h('div', { class: 'inline-buttons' }, copyBtn(), button('Gmail ayarlarını aç', { icon: 'external-link', onClick: () => api.openExternal('https://mail.google.com/mail/u/0/#settings/general') })),
      ],
      'outlook-win': () => {
        const result = h('div');
        const auto = isWin
          ? [
              h('div', { class: 'callout ok' }, icon('sparkles', 16), h('div', { text: 'Tek tıkla kurulum: İmza, görselleriyle birlikte Outlook’un imza klasörüne yüklenir.' })),
              h(
                'div',
                { class: 'inline-buttons' },
                button('Outlook’a otomatik yükle', {
                  icon: 'download',
                  cls: 'primary',
                  onClick: () =>
                    guard(async () => {
                      const res = await installOutlook();
                      result.replaceChildren(
                        h(
                          'div',
                          { class: 'callout ok' },
                          icon('check', 16),
                          h(
                            'div',
                            { html: `<b>“${R.esc(res.name)}”</b> imzası yüklendi. Outlook’ta <b>Dosya › Seçenekler › Posta › İmzalar</b> bölümünden yeni iletiler ve yanıtlar için seçin. Outlook açıksa listede görünmesi için yeniden başlatmanız gerekebilir.` }
                          )
                        )
                      );
                      toast('İmza Outlook’a yüklendi.');
                    }),
                }),
                button('İmza klasörünü aç', { icon: 'folder-open', onClick: () => guard(() => api.outlookOpenFolder()) })
              ),
              result,
              h('div', { class: 'sub-title', text: 'Alternatif: elle ekleme' }),
            ]
          : [h('div', { class: 'callout info' }, icon('info', 16), h('div', { text: 'Otomatik kurulum yalnızca Windows bilgisayarlarda çalışır. Bu bilgisayarda aşağıdaki elle ekleme adımlarını kullanın.' }))];
        return [
          ...auto,
          steps(
            '<b>İmzayı kopyala</b> butonuna tıklayın.',
            'Outlook’ta <b>Dosya › Seçenekler › Posta › İmzalar…</b> bölümünü açın.',
            '<b>Yeni</b>’ye tıklayıp imzaya ad verin.',
            `Düzenleme kutusuna yapıştırın (<b>${paste}</b>) ve <b>Tamam</b>’a tıklayın.`,
            'Sağ taraftan <b>Yeni iletiler</b> ve <b>Yanıtlar/iletmeler</b> için imzayı seçin.'
          ),
          h('div', { class: 'inline-buttons' }, copyBtn()),
        ];
      },
      'outlook-web': () => [
        steps(
          '<b>İmzayı kopyala</b> butonuna tıklayın.',
          'Outlook Web’de (veya Yeni Outlook’ta) ⚙ <b>Ayarlar › Hesaplar › İmzalar</b>’ı açın.',
          '<b>+ Yeni imza</b>’ya tıklayın, ad verin.',
          `Metin kutusuna yapıştırın (<b>${paste}</b>) ve <b>Kaydet</b>’e tıklayın.`,
          '<b>Varsayılan imzaları seçin</b> bölümünden yeni iletiler ve yanıtlar için imzayı seçip kaydedin.'
        ),
        h('div', { class: 'inline-buttons' }, copyBtn(), button('Outlook Web’i aç', { icon: 'external-link', onClick: () => api.openExternal('https://outlook.office.com/mail/') })),
      ],
      'outlook-mac': () => [
        steps(
          '<b>İmzayı kopyala</b> butonuna tıklayın.',
          'Outlook’ta menüden <b>Outlook › Ayarlar › İmzalar</b>’ı açın.',
          '<b>+</b> ile yeni imza ekleyin, ad verin.',
          'Düzenleme alanına yapıştırın (<b>⌘ + V</b>) ve pencereyi kapatarak kaydedin.',
          '<b>Varsayılan imza</b> bölümünden hesabınız için imzayı seçin.'
        ),
        h('div', { class: 'inline-buttons' }, copyBtn()),
      ],
      apple: () => [
        steps(
          '<b>İmzayı kopyala</b> butonuna tıklayın.',
          'Mail uygulamasında <b>Mail › Ayarlar › İmzalar</b>’ı açın.',
          'Soldan hesabınızı seçin, ortadaki <b>+</b> ile yeni imza ekleyin.',
          '<b>“Her zaman varsayılan ileti yazı tipime uydur”</b> kutusunun işaretini kaldırın (yoksa tasarım bozulur).',
          'Sağdaki alanın içeriğini silip yapıştırın (<b>⌘ + V</b>). Pencerenin altındaki <b>İmza seç</b> menüsünden imzayı seçin.'
        ),
        h('div', { class: 'inline-buttons' }, copyBtn()),
      ],
      thunderbird: () => [
        steps(
          '<b>.html olarak kaydet</b> butonuyla imzayı bir dosyaya kaydedin.',
          'Thunderbird’de <b>Hesap Ayarları</b>’nı açıp hesabınızı seçin.',
          '<b>Bunun yerine dosyadaki imzayı kullan (metin, HTML veya görsel)</b> seçeneğini işaretleyin.',
          '<b>Seç…</b> ile kaydettiğiniz .html dosyasını gösterin.'
        ),
        h('p', { class: 'panel-note', text: 'Alternatif: “İmza metni” kutusunda “HTML kullan”ı işaretleyip HTML kodunu yapıştırabilirsiniz.' }),
        h(
          'div',
          { class: 'inline-buttons' },
          button('.html olarak kaydet', { icon: 'file-down', cls: 'primary', onClick: () => guard(saveHtml) }),
          button('HTML kodunu kopyala', { icon: 'file-code', onClick: () => guard(copyHtml) })
        ),
      ],
      mobile: () => [
        h('p', { class: 'panel-note', text: 'Telefon uygulamaları zengin (tasarımlı) imzayı sınırlı destekler.' }),
        steps(
          '<b>Gmail / Outlook uygulaması:</b> Masaüstünde ayarladığınız imza web ve masaüstünde kullanılır; mobil uygulamalar genellikle ayrı, düz metin imza kullanır. Düz metin imzayı kopyalayıp uygulamanın imza ayarına yapıştırabilirsiniz.',
          '<b>iPhone Mail:</b> İmzalı bir e-postayı bilgisayardan kendinize gönderin, iPhone’da imzayı seçip kopyalayın ve <b>Ayarlar › Mail › İmza</b> alanına yapıştırın. Yapıştırdıktan sonra telefonu sallayıp “Geri Al” ile biçimsiz hâline dönmesini engelleyebilirsiniz.'
        ),
        h('div', { class: 'inline-buttons' }, button('Düz metin kopyala', { icon: 'file-text', cls: 'primary', onClick: () => guard(copyPlain) }), copyBtn()),
      ],
    };

    const show = (id) => {
      nav.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
      pane.replaceChildren(h('h3', { class: 'client-title', text: CLIENTS.find((c) => c.id === id).name }), ...panes[id]());
    };
    for (const c of CLIENTS) nav.append(h('button', { type: 'button', dataset: { id: c.id }, onClick: () => show(c.id) }, icon(c.icon, 16), h('span', { text: c.name })));
    show(initial || (isWin ? 'outlook-win' : isMac ? 'apple' : 'gmail'));

    modal({
      title: 'İmzayı mail programına ekle',
      subtitle: `“${sig.name}” — kullandığınız programı seçin`,
      size: 'lg',
      body: h('div', { class: 'client-layout' }, nav, pane),
    });
  }

  function miniPreview(sig) {
    const frame = h('iframe', { class: 'mini-frame', sandbox: 'allow-same-origin', tabindex: '-1', 'aria-hidden': 'true' });
    R.build(sig, { mode: 'embed' }).then((out) => (frame.srcdoc = previewDoc(out.html, { bare: true })));
    return h('div', { class: 'mini' }, frame);
  }

  function openNew() {
    const fill = h('input', { type: 'checkbox', checked: true });
    const presetCards = state.presets.map((p) =>
      h(
        'button',
        {
          type: 'button',
          class: 'new-card',
          onClick: () => {
            const sig = D.normalizeSignature(D.clone(p.signature));
            sig.id = D.uid();
            sig.name = p.signature.person.fullName ? `${p.name} (kopya)` : 'Yeni imza';
            sig.createdAt = sig.updatedAt = Date.now();
            addSignature(sig);
            m.close();
            toast(`“${p.name}” şablonundan imza oluşturuldu. Kişisel bilgilerinizi girin.`);
          },
        },
        miniPreview(D.normalizeSignature(p.signature)),
        h('span', { class: 'new-card-name' }, icon('badge-check', 14), h('span', { text: p.name }))
      )
    );
    const layoutCards = D.TEMPLATES.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: 'new-card',
          title: t.desc,
          onClick: () => {
            const sig = fill.checked ? D.sampleSignature(t.id) : D.blankSignature(t.id);
            sig.name = fill.checked ? `${t.name} imza` : 'Yeni imza';
            addSignature(sig);
            m.close();
          },
        },
        miniPreview(D.sampleSignature(t.id)),
        h('span', { class: 'new-card-name' }, h('span', { text: t.name }), h('small', { text: t.desc }))
      )
    );
    const body = h(
      'div',
      null,
      presetCards.length ? [h('div', { class: 'sub-title', text: 'Kurumsal şablonlar' }), h('div', { class: 'new-grid' }, presetCards)] : null,
      h(
        'div',
        { class: 'sub-title flex' },
        h('span', { text: 'Hazır düzenler' }),
        h('label', { class: 'check' }, fill, h('span', { text: 'Örnek bilgilerle doldur' }))
      ),
      h('div', { class: 'new-grid' }, layoutCards)
    );
    const m = modal({
      title: 'Yeni imza oluştur',
      subtitle: 'Bir düzen seçin; renkleri, yazıları ve tüm alanları sonra özelleştirebilirsiniz.',
      size: 'xl',
      body,
      actions: [{ label: 'Dosyadan içe aktar…', onClick: () => (doImport(), true) }, { label: 'Kapat' }],
    });
  }

  function openSaveAsPreset() {
    const sig = active();
    const name = h('input', { class: 'input', value: sig.company.name ? `${sig.company.name} imzası` : sig.name });
    const strip = h('input', { type: 'checkbox', checked: true });
    modal({
      title: 'Kurumsal şablon olarak kaydet',
      subtitle: 'Tasarımı ve şirket bilgilerini şablon yapın; çalışanlar sadece kendi bilgilerini girsin.',
      body: h(
        'div',
        null,
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Şablon adı' }), name),
        h('label', { class: 'check' }, strip, h('span', { text: 'Kişisel bilgileri temizle (ad, unvan, departman, fotoğraf, e-posta, cep telefonu)' }))
      ),
      actions: [
        { label: 'Vazgeç' },
        {
          label: 'Şablonu kaydet',
          primary: true,
          onClick: () => {
            const n = name.value.trim();
            if (!n) {
              toast('Şablon adı girin.', { type: 'error' });
              return false;
            }
            const data = strip.checked ? D.stripPersonal(sig) : D.clone(sig);
            state.presets.unshift({ id: D.uid(), name: n, createdAt: Date.now(), signature: data });
            scheduleSave();
            toast(`“${n}” kurumsal şablonu kaydedildi.`, { action: { label: 'Şablonlar', fn: openPresets } });
          },
        },
      ],
    });
  }

  function openPresets() {
    const list = h('div', { class: 'preset-list' });
    const draw = () => {
      list.replaceChildren();
      if (!state.presets.length) {
        list.append(h('div', { class: 'empty-note', text: 'Henüz kurumsal şablon yok. Bir imzayı tasarladıktan sonra üst bardaki “Şablon olarak kaydet” ile ekleyin ya da bir .imza dosyası içe aktarın.' }));
        return;
      }
      for (const p of state.presets) {
        list.append(
          h(
            'div',
            { class: 'preset' },
            miniPreview(D.normalizeSignature(p.signature)),
            h(
              'div',
              { class: 'preset-info' },
              h('div', { class: 'preset-name', text: p.name }),
              h('div', { class: 'preset-date', text: new Date(p.createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) }),
              h(
                'div',
                { class: 'inline-buttons' },
                button('Kullan', {
                  icon: 'plus',
                  cls: 'small primary',
                  onClick: () => {
                    const sig = D.normalizeSignature(D.clone(p.signature));
                    sig.id = D.uid();
                    sig.name = 'Yeni imza';
                    sig.createdAt = sig.updatedAt = Date.now();
                    addSignature(sig);
                    m.close();
                    toast('Şablondan imza oluşturuldu. Kişisel bilgilerinizi girin.');
                  },
                }),
                button('Dışa aktar', {
                  icon: 'file-down',
                  cls: 'small',
                  onClick: () =>
                    guard(async () => {
                      const f = await api.exportJson(p.name, { type: `${FILE_TYPE}/preset`, version: 1, preset: p });
                      if (f) toast('Şablon dosyası kaydedildi. Bu dosyayı çalışanlarla paylaşabilirsiniz.', { action: { label: 'Göster', fn: () => api.showItem(f) } });
                    }),
                }),
                button('Sil', {
                  icon: 'trash-2',
                  cls: 'small ghost danger-text',
                  onClick: async () => {
                    if (!(await confirm(`“${p.name}” şablonu silinsin mi? Bu şablondan oluşturulan imzalar etkilenmez.`, { okLabel: 'Sil', danger: true }))) return;
                    state.presets = state.presets.filter((x) => x.id !== p.id);
                    scheduleSave();
                    draw();
                  },
                })
              )
            )
          )
        );
      }
    };
    draw();
    const m = modal({
      title: 'Kurumsal şablonlar',
      subtitle: 'Şirket genelinde aynı imza düzeni: şablonu dışa aktarıp çalışanlara gönderin, onlar içe aktarıp kendi bilgilerini girsin.',
      size: 'lg',
      body: list,
      actions: [{ label: 'Şablon içe aktar…', onClick: () => (doImport(draw), false) }, { label: 'Kapat', primary: true }],
    });
  }

  async function doImport(after) {
    await guard(async () => {
      const data = await api.importJson();
      if (!data) return;
      const type = String(data.type || '');
      let added = 0;
      if (type === `${FILE_TYPE}/preset` && data.preset && data.preset.signature) {
        state.presets.unshift({ ...data.preset, id: D.uid(), signature: D.normalizeSignature(data.preset.signature) });
        toast(`“${data.preset.name}” kurumsal şablonu eklendi.`, { action: { label: 'Kullan', fn: openNew } });
      } else if (type === `${FILE_TYPE}/signature` && data.signature) {
        const sig = D.normalizeSignature(data.signature);
        sig.id = D.uid();
        addSignature(sig);
        toast('İmza içe aktarıldı.');
      } else if (type === `${FILE_TYPE}/backup`) {
        for (const s of data.signatures || []) {
          const sig = D.normalizeSignature(s);
          if (state.signatures.some((x) => x.id === sig.id)) sig.id = D.uid();
          state.signatures.push(sig);
          added++;
        }
        for (const p of data.presets || []) {
          state.presets.push({ ...p, id: state.presets.some((x) => x.id === p.id) ? D.uid() : p.id || D.uid(), signature: D.normalizeSignature(p.signature) });
        }
        renderList();
        toast(`Yedek yüklendi: ${added} imza, ${(data.presets || []).length} şablon.`);
      } else {
        throw new Error('Bu dosya tanınmadı. İmza Stüdyosu ile dışa aktarılmış bir .imza dosyası seçin.');
      }
      scheduleSave();
      if (after) after();
    });
  }

  async function exportSignature() {
    const sig = active();
    const f = await api.exportJson(sig.name, { type: `${FILE_TYPE}/signature`, version: 1, signature: sig });
    if (f) toast('İmza dosyası kaydedildi.', { action: { label: 'Göster', fn: () => api.showItem(f) } });
  }

  async function backup() {
    const date = new Date().toISOString().slice(0, 10);
    const f = await api.exportJson(`imza-yedek-${date}`, { type: `${FILE_TYPE}/backup`, version: 1, signatures: state.signatures, presets: state.presets });
    if (f) toast(`${state.signatures.length} imza ve ${state.presets.length} şablon yedeklendi.`, { action: { label: 'Göster', fn: () => api.showItem(f) } });
  }

  function decodeText(bytes) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\ufeff/, '');
    } catch {
      return new TextDecoder('windows-1254').decode(bytes);
    }
  }

  function parseCsv(text) {
    const firstLine = text.split(/\r?\n/)[0] || '';
    const counts = { ';': 0, ',': 0, '\t': 0 };
    for (const ch of firstLine) if (ch in counts) counts[ch]++;
    const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [];
    let cell = '';
    let q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else cell += ch;
    }
    if (cell || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c.trim()));
  }

  const normKey = (s) =>
    String(s || '')
      .toLocaleLowerCase('tr')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]/g, '');

  const COLUMN_ALIASES = {
    fullName: ['adsoyad', 'adisoyadi', 'adsoyadi', 'isimsoyisim', 'isim', 'name', 'fullname', 'personel', 'calisan'],
    firstName: ['ad', 'adi', 'firstname'],
    lastName: ['soyad', 'soyadi', 'lastname', 'surname'],
    title: ['unvan', 'unvani', 'gorev', 'gorevi', 'pozisyon', 'title', 'position'],
    department: ['departman', 'birim', 'bolum', 'mudurluk', 'department'],
    email: ['eposta', 'epostaadresi', 'email', 'mail', 'mailadresi'],
    phone: ['telefon', 'tel', 'sabittelefon', 'istelefonu', 'phone'],
    mobile: ['cep', 'ceptelefonu', 'ceptel', 'gsm', 'mobil', 'mobile'],
  };
  const COLUMN_NAMES = { fullName: 'Ad Soyad', firstName: 'Ad', lastName: 'Soyad', title: 'Unvan', department: 'Departman', email: 'E-posta', phone: 'Telefon', mobile: 'Cep' };

  function mapColumns(header) {
    const map = {};
    header.forEach((col, i) => {
      const k = normKey(col);
      for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) if (!(field in map) && aliases.includes(k)) map[field] = i;
    });
    return map;
  }

  function personFromRow(row, map) {
    const get = (f) => (f in map ? String(row[map[f]] || '').trim() : '');
    const fullName = get('fullName') || [get('firstName'), get('lastName')].filter(Boolean).join(' ');
    return { fullName, title: get('title'), department: get('department'), email: get('email'), phone: get('phone'), mobile: get('mobile') };
  }

  function applyPerson(base, p) {
    const sig = D.normalizeSignature(D.clone(base));
    sig.id = D.uid();
    sig.createdAt = sig.updatedAt = Date.now();
    sig.name = p.fullName || 'Adsız';
    sig.person = { fullName: p.fullName, title: p.title, department: p.department };
    sig.images.photo.src = '';
    for (const type of ['email', 'mobile', 'phone']) {
      const value = p[type];
      const existing = sig.contacts.find((c) => c.type === type);
      if (existing && (value || type !== 'phone')) existing.value = value;
      else if (!existing && value) sig.contacts.push(D.contact(type, value));
    }
    return sig;
  }

  function openBulk() {
    const baseSel = h(
      'select',
      { class: 'input' },
      h('option', { value: 'active', text: `Açık imza: ${active().name}` }),
      state.presets.map((p) => h('option', { value: p.id, text: `Şablon: ${p.name}` }))
    );
    const addToList = h('input', { type: 'checkbox', checked: true });
    const toFiles = h('input', { type: 'checkbox', checked: true });
    const info = h('div', { class: 'bulk-info' });
    let people = [];

    const pick = () =>
      guard(async () => {
        const file = await api.openCsv();
        if (!file) return;
        const rows = parseCsv(decodeText(file.bytes));
        if (rows.length < 2) throw new Error('Dosyada başlık satırı ve en az bir çalışan satırı olmalı.');
        const map = mapColumns(rows[0]);
        if (!('fullName' in map) && !('firstName' in map)) throw new Error('“Ad Soyad” (veya “Ad” ve “Soyad”) sütunu bulunamadı.');
        people = rows.slice(1).map((r) => personFromRow(r, map)).filter((p) => p.fullName);
        const cols = Object.keys(map).map((k) => COLUMN_NAMES[k]);
        info.replaceChildren(
          h('div', { class: 'callout ok' }, icon('check', 16), h('div', { html: `<b>${R.esc(file.name)}</b>: ${people.length} çalışan bulundu. Eşleşen sütunlar: ${cols.map(R.esc).join(', ')}` })),
          h(
            'table',
            { class: 'bulk-table' },
            h('thead', null, h('tr', null, ['Ad Soyad', 'Unvan', 'Departman', 'E-posta', 'Cep'].map((t) => h('th', { text: t })))),
            h(
              'tbody',
              null,
              people.slice(0, 6).map((p) => h('tr', null, [p.fullName, p.title, p.department, p.email, p.mobile].map((v) => h('td', { text: v || '—' }))))
            )
          ),
          people.length > 6 ? h('p', { class: 'panel-note', text: `… ve ${people.length - 6} kişi daha` }) : null
        );
      });

    const run = async () => {
      if (!people.length) {
        toast('Önce bir CSV dosyası seçin.', { type: 'error' });
        return false;
      }
      if (!addToList.checked && !toFiles.checked) {
        toast('En az bir seçenek işaretleyin.', { type: 'error' });
        return false;
      }
      const base = baseSel.value === 'active' ? active() : state.presets.find((p) => p.id === baseSel.value).signature;
      const sigs = people.map((p) => applyPerson(base, p));
      if (toFiles.checked) {
        const items = [];
        for (const s of sigs) items.push({ name: s.name, html: (await R.build(s, { mode: 'hosted' })).html });
        const res = await guard(() => api.bulkExport(items));
        if (!res) return false;
        toast(`${res.count} imza dosyası kaydedildi.`, { action: { label: 'Göster', fn: () => api.showItem(res.dir) } });
      }
      if (addToList.checked) {
        state.signatures.push(...sigs);
        renderList();
        scheduleSave();
        if (!toFiles.checked) toast(`${sigs.length} imza listeye eklendi.`);
      }
      return true;
    };

    modal({
      title: 'Toplu imza oluştur (CSV)',
      subtitle: 'Çalışan listesinden, seçtiğiniz tasarımla herkese ayrı imza üretin.',
      size: 'lg',
      body: h(
        'div',
        null,
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Temel tasarım' }), baseSel),
        h(
          'div',
          { class: 'callout info' },
          icon('info', 16),
          h(
            'div',
            null,
            'CSV’nin ilk satırı başlık olmalı. Tanınan sütunlar: ',
            h('code', { text: 'Ad Soyad; Unvan; Departman; E-posta; Telefon; Cep' }),
            ' (Excel’de “CSV olarak kaydet” yeterli; virgül veya noktalı virgül olabilir). Telefon boşsa şablondaki şirket numarası kalır.'
          )
        ),
        h('div', { class: 'inline-buttons' }, button('CSV dosyası seç…', { icon: 'file-up', onClick: pick })),
        info,
        h('label', { class: 'check' }, addToList, h('span', { text: 'İmzaları uygulamadaki listeye ekle' })),
        h('label', { class: 'check' }, toFiles, h('span', { text: 'Her çalışan için .html imza dosyası olarak bir klasöre kaydet' }))
      ),
      actions: [{ label: 'Vazgeç' }, { label: 'İmzaları oluştur', primary: true, onClick: run }],
    });
  }

  function wireStatic() {
    const top = $('editorHeadActions');
    top.append(
      iconButton('copy', { title: 'Çoğalt', onClick: () => duplicate(active().id) }),
      iconButton('layers', { title: 'Kurumsal şablon olarak kaydet', onClick: openSaveAsPreset }),
      iconButton('file-down', { title: 'Bu imzayı dosyaya aktar (.imza)', onClick: () => guard(exportSignature) }),
      iconButton('trash-2', { title: 'Sil', cls: 'danger', onClick: () => remove(active().id) })
    );

    $('btnNew').prepend(icon('plus', 16));
    $('btnNew').addEventListener('click', openNew);
    const sideLinks = [
      ['btnTemplates', 'layers', openPresets],
      ['btnBulk', 'users', openBulk],
      ['btnImport', 'import', () => doImport()],
      ['btnBackup', 'save', () => guard(backup)],
    ];
    for (const [id, ic, fn] of sideLinks) {
      $(id).prepend(icon(ic, 16));
      $(id).addEventListener('click', fn);
    }
    $('search').addEventListener('input', renderList);

    $('sigName').addEventListener('input', (e) => {
      const sig = active();
      sig.name = e.target.value;
      sig.updatedAt = Date.now();
      scheduleSave();
      renderListSoon();
    });

    const actions = [
      ['btnAddToMail', 'mail-plus', () => openAddToMail()],
      ['btnCopy', 'clipboard-copy', () => guard(copyRich)],
      ['btnCopyHtml', 'file-code', () => guard(copyHtml)],
      ['btnSaveHtml', 'file-down', () => guard(saveHtml)],
    ];
    for (const [id, ic, fn] of actions) {
      $(id).prepend(icon(ic, 16));
      $(id).addEventListener('click', fn);
    }

    for (const [groupId, key] of [
      ['pvWidth', 'previewWidth'],
      ['pvTheme', 'previewTheme'],
    ]) {
      $(groupId).addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        state.settings[key] = b.dataset.value;
        applyPreviewMode();
        if (key === 'previewTheme') schedulePreview(0);
        scheduleSave();
      });
    }
    document.querySelectorAll('[data-icon]').forEach((el) => el.prepend(icon(el.dataset.icon, 15)));

    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => e.preventDefault());

    api.onMenu((action) => {
      if (action === 'new') openNew();
      else if (action === 'save') saveNow().then(() => toast('Kaydedildi'));
      else if (action === 'import') doImport();
      else if (action === 'backup') guard(backup);
      else if (action === 'help') openAddToMail();
    });

    window.addEventListener('beforeunload', () => {
      if (saveTimer) saveNow();
    });
  }

  async function init() {
    document.body.classList.add(`platform-${api.platform}`);
    api.info().then((i) => ($('appVersion').textContent = `· v${i.version}`)).catch(() => {});
    editor = new I.Editor($('editorBody'), {
      onChange: onSignatureChanged,
      onAction: (a) => {
        if (a === 'exportAssets') guard(exportAssets);
      },
    });
    const origSetTab = editor.setTab.bind(editor);
    editor.setTab = (tab) => {
      state.settings.tab = tab;
      scheduleSave();
      origSetTab(tab);
    };

    wireStatic();

    let saved = null;
    try {
      saved = await api.loadState();
    } catch (e) {
      toast('Kayıtlı veriler okunamadı: ' + e.message, { type: 'error' });
    }
    if (saved) {
      state.signatures = (saved.signatures || []).map(D.normalizeSignature);
      state.presets = (saved.presets || []).filter((p) => p && p.signature).map((p) => ({ ...p, signature: D.normalizeSignature(p.signature) }));
      state.settings = { ...state.settings, ...(saved.settings || {}) };
    }
    const firstRun = !state.signatures.length;
    if (firstRun) state.signatures.push(D.sampleSignature());
    if (!state.signatures.some((s) => s.id === state.settings.activeId)) state.settings.activeId = state.signatures[0].id;

    applyPreviewMode();
    mountEditor();
    renderList();
    await renderPreview();
    setSaveState('Tüm değişiklikler kaydedildi', 'ok');
    if (firstRun) {
      saveNow();
      toast('Hoş geldiniz! Örnek imzayı düzenleyerek başlayabilir ya da “Yeni imza” ile bir düzen seçebilirsiniz.', { type: 'info', timeout: 6500 });
    }
  }

  I.app = { state, active, renderPreview, buildFor, openAddToMail, openNew, openBulk, openPresets, parseCsv, mapColumns, personFromRow };
  init();
})();
