(function () {
  const I = (window.Imza = window.Imza || {});
  const D = I.defaults;
  const G = I.gfx;
  const { h, icon, button, iconButton, toast } = I.ui;

  const TABS = [
    { id: 'info', label: 'Bilgiler', icon: 'user' },
    { id: 'images', label: 'Görseller', icon: 'image' },
    { id: 'social', label: 'Sosyal', icon: 'share-2' },
    { id: 'design', label: 'Tasarım', icon: 'palette' },
    { id: 'extra', label: 'Ekstra', icon: 'sparkles' },
  ];

  const FOLLOWS_PRIMARY = ['style.iconColor', 'style.dividerColor', 'style.socialColor', 'cta.bg'];

  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  function setPath(obj, path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    const target = keys.reduce((o, k) => o[k], obj);
    target[last] = value;
  }

  function normHex(v) {
    let x = String(v || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(x)) x = x.split('').map((c) => c + c).join('');
    return /^[0-9a-f]{6}$/i.test(x) ? '#' + x.toUpperCase() : null;
  }

  function move(arr, i, d) {
    const j = i + d;
    if (j < 0 || j >= arr.length) return false;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return true;
  }

  function templateSketch(id) {
    const A = 'var(--accent)';
    const L = 'currentColor';
    const bars = (x, y, ws, gap = 9, op = 0.35) =>
      ws.map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="4" rx="2" fill="${L}" opacity="${i === 0 ? 0.8 : op}"/>`).join('');
    const svg = {
      klasik: `<circle cx="22" cy="35" r="12" fill="${A}" opacity=".85"/><rect x="42" y="14" width="2" height="42" fill="${A}"/>${bars(52, 16, [44, 32, 50, 40, 36])}`,
      dikey: `${bars(14, 10, [44, 30])}<rect x="14" y="30" width="70" height="2" fill="${A}"/>${bars(14, 38, [50, 42, 36], 8)}<rect x="14" y="62" width="22" height="6" rx="2" fill="${A}" opacity=".6"/>`,
      modern: `<circle cx="20" cy="22" r="11" fill="${A}" opacity=".85"/>${bars(38, 12, [42, 28])}<rect x="38" y="31" width="12" height="3" fill="${A}"/>${bars(38, 39, [46, 40], 8)}<rect x="10" y="56" width="100" height="1" fill="${L}" opacity=".3"/><rect x="10" y="61" width="22" height="6" rx="2" fill="${A}" opacity=".6"/><circle cx="92" cy="64" r="3" fill="${A}"/><circle cx="102" cy="64" r="3" fill="${A}"/>`,
      kartvizit: `<rect x="6" y="8" width="108" height="56" rx="6" fill="${A}" opacity=".12"/><rect x="6" y="8" width="4" height="56" rx="2" fill="${A}"/><circle cx="30" cy="36" r="11" fill="${A}" opacity=".85"/>${bars(48, 20, [40, 28, 44, 34])}<rect x="94" y="14" width="14" height="8" rx="2" fill="${A}" opacity=".6"/>`,
      serit: `<rect x="8" y="8" width="104" height="24" rx="4" fill="${A}"/><rect x="16" y="14" width="40" height="4" rx="2" fill="#fff"/><rect x="16" y="23" width="28" height="3" rx="1.5" fill="#fff" opacity=".7"/><rect x="8" y="32" width="104" height="34" rx="4" fill="none" stroke="${A}" stroke-opacity=".3"/>${bars(16, 39, [34, 46, 40], 8)}<rect x="86" y="44" width="20" height="10" rx="2" fill="${A}" opacity=".6"/>`,
      minimal: `${bars(14, 22, [70, 46], 10)}<rect x="14" y="44" width="92" height="3" rx="1.5" fill="${L}" opacity=".3"/>`,
    }[id];
    return `<svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true">${svg}</svg>`;
  }

  class Editor {
    constructor(root, { onChange, onAction }) {
      this.root = root;
      this.onChange = onChange;
      this.onAction = onAction;
      this.tab = 'info';
      this.sig = null;
    }

    load(sig) {
      this.sig = sig;
      this.render();
    }

    setTab(tab) {
      this.tab = tab;
      this.render();
    }

    get(path) {
      return getPath(this.sig, path);
    }

    set(path, value) {
      const s = this.sig;
      if (path === 'style.primaryColor') {
        const old = String(s.style.primaryColor).toLowerCase();
        for (const p of FOLLOWS_PRIMARY) if (String(getPath(s, p)).toLowerCase() === old) setPath(s, p, value);
        setPath(s, path, value);
        this.syncAll();
      } else {
        setPath(s, path, value);
      }
      this.changed();
    }

    changed() {
      this.sig.updatedAt = Date.now();
      this.refreshConds();
      this.onChange(this.sig);
    }

    bind(path, sync) {
      this.bindings.push({ path, sync });
    }

    syncAll() {
      for (const b of this.bindings) b.sync(this.get(b.path));
    }

    when(el, fn) {
      this.conds.push({ el, fn });
      el.hidden = !fn();
      return el;
    }

    refreshConds() {
      for (const c of this.conds) c.el.hidden = !c.fn();
    }

    field(label, control, { hint, cls = '' } = {}) {
      return h('label', { class: `field ${cls}` }, h('span', { class: 'field-label', text: label }), control, hint ? h('small', { class: 'hint', text: hint }) : null);
    }

    text(path, { placeholder = '', type = 'text', maxlength } = {}) {
      const el = h('input', { type, class: 'input', placeholder, value: this.get(path) || '', maxlength, spellcheck: 'false' });
      el.addEventListener('input', () => this.set(path, el.value));
      this.bind(path, (v) => {
        if (document.activeElement !== el) el.value = v || '';
      });
      return el;
    }

    textarea(path, { rows = 4, placeholder = '' } = {}) {
      const el = h('textarea', { class: 'input', rows, placeholder });
      el.value = this.get(path) || '';
      el.addEventListener('input', () => this.set(path, el.value));
      this.bind(path, (v) => {
        if (document.activeElement !== el) el.value = v || '';
      });
      return el;
    }

    color(path) {
      const val = normHex(this.get(path)) || '#000000';
      const picker = h('input', { type: 'color', class: 'color-swatch', value: val.toLowerCase() });
      const txt = h('input', { type: 'text', class: 'input color-text', value: val, maxlength: 7, spellcheck: 'false' });
      picker.addEventListener('input', () => {
        const v = picker.value.toUpperCase();
        txt.value = v;
        this.set(path, v);
      });
      txt.addEventListener('input', () => {
        const v = normHex(txt.value);
        txt.classList.toggle('invalid', !v);
        if (v) {
          picker.value = v.toLowerCase();
          this.set(path, v);
        }
      });
      txt.addEventListener('blur', () => {
        txt.value = normHex(this.get(path)) || '#000000';
        txt.classList.remove('invalid');
      });
      this.bind(path, (v) => {
        const n = normHex(v) || '#000000';
        picker.value = n.toLowerCase();
        if (document.activeElement !== txt) txt.value = n;
      });
      return h('div', { class: 'color-field' }, picker, txt);
    }

    range(path, { min, max, step = 1, unit = 'px' } = {}) {
      const fmt = (v) => (step < 1 ? Number(v).toFixed(2).replace(/0$/, '') : v) + unit;
      const out = h('output', { class: 'range-value', text: fmt(this.get(path)) });
      const el = h('input', { type: 'range', class: 'range', min, max, step, value: this.get(path) });
      el.addEventListener('input', () => {
        out.textContent = fmt(el.value);
        this.set(path, Number(el.value));
      });
      this.bind(path, (v) => {
        el.value = v;
        out.textContent = fmt(v);
      });
      return h('div', { class: 'range-field' }, el, out);
    }

    select(path, options) {
      const el = h(
        'select',
        { class: 'input' },
        options.map((o) => h('option', { value: o.value, text: o.label }))
      );
      el.value = this.get(path);
      el.addEventListener('change', () => this.set(path, el.value));
      this.bind(path, (v) => (el.value = v));
      return el;
    }

    segmented(path, options, { onPick } = {}) {
      const wrap = h('div', { class: 'seg' });
      const paint = (v) => wrap.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.value === String(v)));
      for (const o of options) {
        wrap.append(
          h(
            'button',
            {
              type: 'button',
              dataset: { value: String(o.value) },
              title: o.title || o.label,
              onClick: () => {
                this.set(path, o.value);
                paint(o.value);
                if (onPick) onPick(o.value);
              },
            },
            o.icon ? icon(o.icon, 15) : null,
            o.label ? h('span', { text: o.label }) : null
          )
        );
      }
      paint(this.get(path));
      this.bind(path, paint);
      return wrap;
    }

    toggle(path, label) {
      const el = h('input', { type: 'checkbox', checked: !!this.get(path) });
      el.addEventListener('change', () => this.set(path, el.checked));
      this.bind(path, (v) => (el.checked = !!v));
      return h('label', { class: 'switch' }, el, h('span', { class: 'switch-track' }), h('span', { class: 'switch-label', text: label }));
    }

    section(title, ...children) {
      return h('section', { class: 'panel' }, title ? h('h3', { class: 'panel-title', text: title }) : null, ...children);
    }

    grid(...children) {
      return h('div', { class: 'grid-2' }, ...children);
    }

    render() {
      this.bindings = [];
      this.conds = [];
      const tabs = h(
        'nav',
        { class: 'tabs', role: 'tablist' },
        TABS.map((t) =>
          h(
            'button',
            { type: 'button', role: 'tab', class: `tab ${t.id === this.tab ? 'active' : ''}`, onClick: () => this.setTab(t.id) },
            icon(t.icon, 15),
            h('span', { text: t.label })
          )
        )
      );
      const body = h('div', { class: 'editor-scroll' });
      const content = {
        info: () => this.tabInfo(),
        images: () => this.tabImages(),
        social: () => this.tabSocial(),
        design: () => this.tabDesign(),
        extra: () => this.tabExtra(),
      }[this.tab]();
      body.append(...[].concat(content));
      const prevScroll = this.root.querySelector('.editor-scroll');
      const keep = prevScroll && this._lastTab === this.tab ? prevScroll.scrollTop : 0;
      this.root.replaceChildren(tabs, body);
      body.scrollTop = keep;
      this._lastTab = this.tab;
    }

    tabInfo() {
      return [
        this.section(
          'Kişi',
          this.field('Ad Soyad', this.text('person.fullName', { placeholder: 'Ad Soyad' })),
          this.grid(
            this.field('Unvan', this.text('person.title', { placeholder: 'ör. Satış Müdürü' })),
            this.field('Departman', this.text('person.department', { placeholder: 'ör. Kurumsal Satış' }))
          )
        ),
        this.section(
          'Şirket',
          this.field('Şirket adı', this.text('company.name', { placeholder: 'Şirket A.Ş.' })),
          this.field('Slogan / alt başlık', this.text('company.slogan', { placeholder: 'İsteğe bağlı' }))
        ),
        this.section('İletişim satırları', h('p', { class: 'panel-note', text: 'Satırları sıralayabilir, gizleyebilir veya özel alan ekleyebilirsiniz. Etiket, “Metin etiket” modunda görünür (ör. T, Tel:, Telefon).' }), this.contactsEditor()),
      ];
    }

    contactsEditor() {
      const sig = this.sig;
      const list = h('div', { class: 'rows' });
      const redraw = () => list.replaceChildren(...sig.contacts.map((c, i) => row(c, i)));

      const row = (c, i) => {
        const type = D.CONTACT_TYPES[c.type] || D.CONTACT_TYPES.custom;
        const pickBtn = h('button', { type: 'button', class: 'icon-pick', title: 'İkonu değiştir', html: G.ui(c.icon || type.icon, 16) });
        const pop = h(
          'div',
          { class: 'icon-pop', hidden: true },
          D.CONTACT_ICONS.map((name) =>
            h('button', {
              type: 'button',
              class: name === c.icon ? 'active' : '',
              title: name,
              html: G.ui(name, 16),
              onClick: () => {
                c.icon = name;
                redraw();
                this.changed();
              },
            })
          )
        );
        pickBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const open = pop.hidden;
          document.querySelectorAll('.icon-pop').forEach((p) => (p.hidden = true));
          pop.hidden = !open;
          if (open) setTimeout(() => document.addEventListener('click', () => (pop.hidden = true), { once: true }), 0);
        });

        const label = h('input', { class: 'input label-input', value: c.label, placeholder: 'Etiket', title: 'Etiket', maxlength: 24 });
        label.addEventListener('input', () => {
          c.label = label.value;
          this.changed();
        });
        const value = h('input', { class: 'input', value: c.value, placeholder: type.placeholder, title: type.name, spellcheck: 'false' });
        value.addEventListener('input', () => {
          c.value = value.value;
          this.changed();
        });
        const vis = iconButton(c.visible === false ? 'eye-off' : 'eye', {
          title: c.visible === false ? 'Göster' : 'Gizle',
          onClick: () => {
            c.visible = c.visible === false;
            redraw();
            this.changed();
          },
        });
        const up = iconButton('chevron-up', { title: 'Yukarı taşı', disabled: i === 0, onClick: () => move(sig.contacts, i, -1) && (redraw(), this.changed()) });
        const down = iconButton('chevron-down', { title: 'Aşağı taşı', disabled: i === sig.contacts.length - 1, onClick: () => move(sig.contacts, i, 1) && (redraw(), this.changed()) });
        const del = iconButton('trash-2', {
          title: 'Sil',
          cls: 'danger',
          onClick: () => {
            sig.contacts.splice(i, 1);
            redraw();
            this.changed();
          },
        });

        const extra = [];
        if (c.type === 'custom' || c.type === 'address') {
          const lk = h('input', { class: 'input small', value: c.link || '', placeholder: c.type === 'address' ? 'Harita bağlantısı (isteğe bağlı)' : 'Bağlantı (isteğe bağlı, ör. https://…)', spellcheck: 'false' });
          lk.addEventListener('input', () => {
            c.link = lk.value;
            this.changed();
          });
          extra.push(h('div', { class: 'row-extra' }, lk));
        }

        return h(
          'div',
          { class: `row ${c.visible === false ? 'muted' : ''}` },
          h('div', { class: 'row-caption', text: type.name }),
          h('div', { class: 'row-main' }, h('div', { class: 'icon-pick-wrap' }, pickBtn, pop), label, value, h('div', { class: 'row-actions' }, vis, up, down, del)),
          extra
        );
      };

      redraw();
      const add = h(
        'div',
        { class: 'add-bar' },
        h('span', { class: 'add-label', text: 'Ekle:' }),
        Object.entries(D.CONTACT_TYPES).map(([type, t]) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              onClick: () => {
                sig.contacts.push(D.contact(type));
                redraw();
                this.changed();
                const inputs = list.querySelectorAll('.row:last-child .row-main .input');
                if (inputs[1]) inputs[1].focus();
              },
            },
            icon(t.icon, 14),
            h('span', { text: t.name })
          )
        )
      );
      return h('div', null, list, add);
    }

    tabImages() {
      const s = this.sig;
      return [
        h(
          'div',
          { class: 'callout info' },
          icon('info', 16),
          h(
            'div',
            null,
            h('b', { text: 'Gmail kullanıyorsanız: ' }),
            'Gmail, imzaya gömülü (yüklenen) görselleri kabul etmez. Görselleri internet adresi (URL) ile ekleyin ya da ',
            h('a', { href: '#', text: 'Ekstra › Görsel barındırma', onClick: (e) => (e.preventDefault(), this.setTab('extra')) }),
            ' bölümünü kullanın. Outlook ve Apple Mail yüklenen görselleri sorunsuz gösterir.'
          )
        ),
        this.imageCard('logo', 'Logo', [
          this.field('Genişlik', this.range('images.logo.width', { min: 40, max: 300 })),
          this.field('Tıklanınca açılacak adres', this.text('images.logo.link', { placeholder: 'Boş bırakılırsa web sitesi kullanılır' })),
        ]),
        this.imageCard(
          'photo',
          'Profil fotoğrafı',
          [
            this.field('Boyut', this.range('images.photo.size', { min: 40, max: 160 })),
            this.field(
              'Şekil',
              this.segmented('images.photo.shape', [
                { value: 'circle', label: 'Daire' },
                { value: 'rounded', label: 'Yuvarlak köşe' },
                { value: 'square', label: 'Kare' },
              ])
            ),
            this.when(h('p', { class: 'panel-note warn-text', text: 'Minimal şablonda fotoğraf gösterilmez.' }), () => s.template === 'minimal'),
          ]
        ),
        this.imageCard('banner', 'Afiş / kampanya görseli', [
          this.field('Genişlik', this.range('images.banner.width', { min: 200, max: 640 })),
          this.field('Tıklanınca açılacak adres', this.text('images.banner.link', { placeholder: 'https://…' })),
        ]),
      ];
    }

    imageCard(key, title, controls) {
      const img = this.sig.images[key];
      const thumb = h('div', { class: 'thumb' });
      const urlInput = h('input', { class: 'input', placeholder: 'veya görsel adresi: https://…/logo.png', spellcheck: 'false' });
      const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml', hidden: true });
      const removeBtn = button('Kaldır', { icon: 'trash-2', cls: 'ghost small danger-text' });

      const paint = () => {
        const src = img.src;
        thumb.replaceChildren(src ? h('img', { src, alt: '' }) : h('div', { class: 'thumb-empty' }, icon('image', 22), h('span', { text: 'Görsel yok' })));
        thumb.classList.toggle('photo', key === 'photo');
        urlInput.value = src && !G.isData(src) ? src : '';
        removeBtn.hidden = !src;
      };

      const accept = async (f) => {
        try {
          img.src = await G.importFile(f, key);
          paint();
          this.changed();
        } catch (e) {
          toast(e.message, { type: 'error' });
        }
      };

      file.addEventListener('change', () => file.files[0] && accept(file.files[0]));
      let urlTimer;
      urlInput.addEventListener('input', () => {
        clearTimeout(urlTimer);
        urlTimer = setTimeout(() => {
          img.src = urlInput.value.trim();
          paint();
          this.changed();
        }, 500);
      });
      removeBtn.addEventListener('click', () => {
        img.src = '';
        paint();
        this.changed();
      });

      const drop = h(
        'div',
        { class: 'drop' },
        thumb,
        h(
          'div',
          { class: 'drop-side' },
          h('div', { class: 'drop-text', text: 'Dosyayı buraya sürükleyin' }),
          h('div', { class: 'drop-buttons' }, button('Dosya seç', { icon: 'upload', cls: 'small', onClick: () => file.click() }), removeBtn),
          urlInput,
          file
        )
      );
      drop.addEventListener('dragover', (e) => {
        e.preventDefault();
        drop.classList.add('over');
      });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', (e) => {
        e.preventDefault();
        drop.classList.remove('over');
        const f = e.dataTransfer.files[0];
        if (f) accept(f);
      });
      paint();
      return this.section(title, drop, ...controls);
    }

    tabSocial() {
      const s = this.sig.style;
      return [
        this.section('Sosyal medya hesapları', this.socialsEditor()),
        this.section(
          'Görünüm',
          this.field(
            'Gösterim',
            this.segmented('style.socialStyle', [
              { value: 'icon', label: 'İkon' },
              { value: 'text', label: 'Metin bağlantı' },
            ])
          ),
          this.when(
            h(
              'div',
              null,
              this.field(
                'Şekil',
                this.segmented('style.socialShape', [
                  { value: 'circle', label: 'Daire' },
                  { value: 'rounded', label: 'Yuvarlak' },
                  { value: 'square', label: 'Kare' },
                  { value: 'plain', label: 'Sade' },
                ])
              ),
              this.field('Boyut', this.range('style.socialSize', { min: 14, max: 40 }))
            ),
            () => s.socialStyle === 'icon'
          ),
          this.field(
            'Renk',
            this.segmented('style.socialColorMode', [
              { value: 'brand', label: 'Marka renkleri', title: 'Her ağın kendi rengi' },
              { value: 'primary', label: 'Ana renk' },
              { value: 'custom', label: 'Özel' },
            ])
          ),
          this.when(this.field('Özel renk', this.color('style.socialColor')), () => s.socialColorMode === 'custom')
        ),
      ];
    }

    socialsEditor() {
      const sig = this.sig;
      const list = h('div', { class: 'rows' });
      const redraw = () => {
        list.replaceChildren(...sig.socials.map((x, i) => row(x, i)));
        if (!sig.socials.length) list.append(h('div', { class: 'empty-note', text: 'Henüz hesap eklenmedi. Aşağıdan bir ağ seçin.' }));
      };
      const row = (x, i) => {
        const net = D.SOCIAL_NETWORKS.find((n) => n.id === x.network) || D.SOCIAL_NETWORKS[0];
        const badge = h('span', { class: 'net-badge', html: G.uiSocial(x.network, 18) });
        const sel = h(
          'select',
          { class: 'input net-select' },
          D.SOCIAL_NETWORKS.map((n) => h('option', { value: n.id, text: G.socialMeta(n.id).title }))
        );
        sel.value = x.network;
        sel.addEventListener('change', () => {
          x.network = sel.value;
          redraw();
          this.changed();
        });
        const url = h('input', { class: 'input', value: x.url, placeholder: net.placeholder, spellcheck: 'false' });
        url.addEventListener('input', () => {
          x.url = url.value;
          this.changed();
        });
        return h(
          'div',
          { class: 'row' },
          h(
            'div',
            { class: 'row-main' },
            badge,
            sel,
            url,
            h(
              'div',
              { class: 'row-actions' },
              iconButton('chevron-up', { title: 'Yukarı taşı', disabled: i === 0, onClick: () => move(sig.socials, i, -1) && (redraw(), this.changed()) }),
              iconButton('chevron-down', { title: 'Aşağı taşı', disabled: i === sig.socials.length - 1, onClick: () => move(sig.socials, i, 1) && (redraw(), this.changed()) }),
              iconButton('trash-2', { title: 'Sil', cls: 'danger', onClick: () => (sig.socials.splice(i, 1), redraw(), this.changed()) })
            )
          )
        );
      };
      redraw();
      const add = h(
        'div',
        { class: 'net-grid' },
        D.SOCIAL_NETWORKS.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'net-add',
              title: G.socialMeta(n.id).title + ' ekle',
              onClick: () => {
                sig.socials.push({ id: D.uid(), network: n.id, url: '' });
                redraw();
                this.changed();
                const inputs = list.querySelectorAll('.row:last-child input.input');
                if (inputs.length) inputs[inputs.length - 1].focus();
              },
            },
            h('span', { html: G.uiSocial(n.id, 18) }),
            h('span', { text: G.socialMeta(n.id).title })
          )
        )
      );
      return h('div', null, list, h('div', { class: 'sub-title', text: 'Hesap ekle' }), add);
    }

    tabDesign() {
      const sig = this.sig;
      const s = sig.style;
      const tplGrid = h(
        'div',
        { class: 'tpl-grid' },
        D.TEMPLATES.map((t) =>
          h(
            'button',
            {
              type: 'button',
              class: `tpl ${sig.template === t.id ? 'active' : ''}`,
              title: t.desc,
              onClick: () => {
                sig.template = t.id;
                this.changed();
                this.render();
              },
            },
            h('span', { class: 'tpl-art', html: templateSketch(t.id) }),
            h('span', { class: 'tpl-name', text: t.name })
          )
        )
      );
      const tplMeta = D.TEMPLATES.find((t) => t.id === sig.template) || {};

      const palette = h(
        'div',
        { class: 'palette' },
        D.PALETTES.map((p) =>
          h('button', {
            type: 'button',
            class: 'pal',
            title: p.name,
            style: { background: p.primary },
            onClick: () => this.set('style.primaryColor', p.primary),
          })
        )
      );

      return [
        this.section('Şablon', tplGrid, h('p', { class: 'panel-note', text: tplMeta.desc || '' })),
        this.section(
          'Renkler',
          palette,
          this.grid(
            this.field('Ana renk', this.color('style.primaryColor'), { hint: 'İkon, çizgi ve vurgular' }),
            this.field('İsim', this.color('style.nameColor')),
            this.field('Unvan', this.color('style.titleColor')),
            this.field('Metin', this.color('style.textColor')),
            this.field('Bağlantılar', this.color('style.linkColor')),
            tplMeta.cardBg ? this.field('Kart zemini', this.color('style.cardBackground')) : null,
            tplMeta.header ? this.field('Şerit yazı rengi', this.color('style.headerTextColor')) : null
          )
        ),
        this.section(
          'Yazı',
          this.field('Yazı tipi', this.select('style.fontFamily', D.FONTS.map((f) => ({ value: f.value, label: f.label }))), {
            hint: 'E-posta programlarında güvenle görünen yazı tipleri listelenir.',
          }),
          this.grid(
            this.field('Metin boyutu', this.range('style.fontSize', { min: 10, max: 18 })),
            this.field('Unvan boyutu', this.range('style.titleSize', { min: 10, max: 20 })),
            this.field('İsim boyutu', this.range('style.nameSize', { min: 12, max: 34 })),
            this.field('Satır yüksekliği', this.range('style.lineHeight', { min: 1.1, max: 2, step: 0.05, unit: '' }))
          ),
          this.field(
            'İsim kalınlığı',
            this.segmented('style.nameWeight', [
              { value: '400', label: 'Normal' },
              { value: '600', label: 'Orta' },
              { value: '700', label: 'Kalın' },
              { value: '800', label: 'Çok kalın' },
            ])
          ),
          this.toggle('style.nameUppercase', 'İsmi büyük harfle yaz')
        ),
        this.section(
          'İletişim satırları',
          this.field(
            'Etiket',
            this.segmented('style.labelMode', [
              { value: 'icon', label: 'İkon' },
              { value: 'text', label: 'Metin etiket' },
              { value: 'none', label: 'Yok' },
            ])
          ),
          this.when(
            h(
              'div',
              null,
              this.field(
                'İkon şekli',
                this.segmented('style.iconShape', [
                  { value: 'circle', label: 'Daire' },
                  { value: 'rounded', label: 'Yuvarlak' },
                  { value: 'square', label: 'Kare' },
                  { value: 'plain', label: 'Sade' },
                ])
              ),
              this.grid(this.field('İkon boyutu', this.range('style.iconSize', { min: 12, max: 28 })), this.field('İkon rengi', this.color('style.iconColor')))
            ),
            () => s.labelMode === 'icon'
          ),
          this.when(
            this.field(
              'Yerleşim',
              this.segmented('style.contactLayout', [
                { value: 'list', label: 'Alt alta' },
                { value: 'inline', label: 'Yan yana' },
              ])
            ),
            () => sig.template !== 'minimal'
          ),
          this.grid(
            this.field('Ayraç karakteri', this.select('style.separator', ['|', '·', '•', '/', '–', '◆'].map((v) => ({ value: v, label: v })))),
            this.field('Satır arası boşluk', this.range('style.rowGap', { min: 0, max: 12 }))
          )
        ),
        this.section(
          'Ayırıcı çizgi',
          this.toggle('style.dividerShow', 'Çizgiyi göster'),
          this.when(
            h(
              'div',
              null,
              this.grid(this.field('Kalınlık', this.range('style.dividerWidth', { min: 1, max: 6 })), this.field('Renk', this.color('style.dividerColor'))),
              this.field(
                'Çizgi stili',
                this.segmented('style.dividerStyle', [
                  { value: 'solid', label: 'Düz' },
                  { value: 'dashed', label: 'Kesikli' },
                  { value: 'dotted', label: 'Noktalı' },
                ])
              )
            ),
            () => s.dividerShow
          )
        ),
        this.section(
          'Yerleşim',
          this.grid(
            this.field('Bölümler arası boşluk', this.range('style.spacing', { min: 6, max: 40 })),
            this.field('En fazla genişlik', this.range('style.maxWidth', { min: 360, max: 800, step: 10 }))
          ),
          this.field(
            'Dikey hizalama',
            this.segmented('style.verticalAlign', [
              { value: 'top', label: 'Üst' },
              { value: 'middle', label: 'Orta' },
            ])
          )
        ),
      ];
    }

    tabExtra() {
      const sig = this.sig;
      return [
        this.section(
          'Eylem butonu',
          this.toggle('cta.enabled', 'İmzanın altına buton ekle'),
          this.when(
            h(
              'div',
              null,
              this.grid(
                this.field('Buton metni', this.text('cta.text', { placeholder: 'Toplantı planlayın' })),
                this.field('Bağlantı', this.text('cta.url', { placeholder: 'https://…' }))
              ),
              this.grid(this.field('Buton rengi', this.color('cta.bg')), this.field('Yazı rengi', this.color('cta.color'))),
              this.field('Köşe yuvarlaklığı', this.range('cta.radius', { min: 0, max: 24 }))
            ),
            () => sig.cta.enabled
          )
        ),
        this.section(
          'Yasal uyarı / alt not',
          this.toggle('disclaimer.enabled', 'İmzanın altına metin ekle'),
          this.when(
            h(
              'div',
              null,
              this.field('Metin', this.textarea('disclaimer.text', { rows: 5 })),
              h(
                'div',
                { class: 'inline-buttons' },
                button('KVKK / gizlilik metni', { icon: 'file-text', cls: 'small', onClick: () => (this.set('disclaimer.text', D.KVKK_TEXT), this.syncAll()) }),
                button('Çevre notu ekle', {
                  icon: 'plus',
                  cls: 'small',
                  onClick: () => {
                    const t = (sig.disclaimer.text || '').trim();
                    this.set('disclaimer.text', t ? `${t}\n\n${D.ECO_TEXT}` : D.ECO_TEXT);
                    this.syncAll();
                  },
                })
              ),
              this.grid(this.field('Yazı boyutu', this.range('disclaimer.size', { min: 8, max: 14 })), this.field('Renk', this.color('disclaimer.color')))
            ),
            () => sig.disclaimer.enabled
          )
        ),
        this.section(
          'Görsel barındırma (Gmail için)',
          h(
            'p',
            { class: 'panel-note' },
            'Gmail gömülü görselleri kabul etmediği için görsellerin bir web sunucusunda durması gerekir. ',
            '1) “Görselleri dışa aktar” ile dosyaları bir klasöre kaydedin. 2) Bu klasörün içeriğini şirket sitenize yükleyin (ör. https://sirket.com/imza/). ',
            '3) Adresi aşağıya yazın. Bundan sonra kopyalanan imzada görseller bu adresten yüklenir.'
          ),
          this.field('Görsel adresi (klasör URL)', this.text('hosting.baseUrl', { placeholder: 'https://sirket.com/imza' })),
          h('div', { class: 'inline-buttons' }, button('Görselleri dışa aktar', { icon: 'folder-open', cls: 'small', onClick: () => this.onAction('exportAssets') }))
        ),
      ];
    }
  }

  I.Editor = Editor;
  I.templateSketch = templateSketch;
})();
