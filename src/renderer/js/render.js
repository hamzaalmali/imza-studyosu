(function () {
  const I = (window.Imza = window.Imza || {});
  const { gfx } = I;
  const D = I.defaults;

  const ASSET_DIR_TOKEN = '__IMZA_ASSET_DIR__';
  const TOKEN_RE = /\{\{asset:([A-Za-z0-9._-]+)\}\}/g;
  const T = 'cellpadding="0" cellspacing="0" border="0" role="presentation"';

  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const escNl = (v) => esc(v).replace(/\r?\n/g, '<br>');
  const trim = (v) => String(v == null ? '' : v).trim();

  function toRgb(hex) {
    let h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const x = toRgb(a);
    const y = toRgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  function normUrl(u) {
    u = trim(u);
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(u)) return 'mailto:' + u;
    return 'https://' + u.replace(/^\/+/, '');
  }
  const displayUrl = (u) => trim(u).replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const telHref = (v) => 'tel:' + trim(v).replace(/[^\d+]/g, '');

  function contactHref(c) {
    const v = trim(c.value);
    switch (c.type) {
      case 'phone':
      case 'mobile':
        return telHref(v);
      case 'email':
        return 'mailto:' + v;
      case 'website':
        return normUrl(v);
      default:
        return c.link ? normUrl(c.link) : '';
    }
  }

  function socialHref(x) {
    const u = trim(x.url);
    if (x.network === 'whatsapp' && /^[+\d\s()-]+$/.test(u)) return 'https://wa.me/' + u.replace(/\D/g, '');
    return normUrl(u);
  }

  const R = (content, style = '') => (content ? `<tr><td style="${style}">${content}</td></tr>` : '');
  const stack = (rows, style = '') => `<table ${T} style="border-collapse:collapse;${style}">${rows.join('')}</table>`;

  function link(href, inner, style = '') {
    if (!href) return inner;
    return `<a href="${esc(href)}" target="_blank" style="text-decoration:none;${style}">${inner}</a>`;
  }

  function imgTag(im, alt, extra = '') {
    if (!im) return '';
    const h = im.height ? ` height="${im.height}"` : '';
    const hs = im.height ? `height:${im.height}px;` : 'height:auto;';
    const r = im.radius ? `border-radius:${im.radius}px;` : '';
    return (
      `<img src="${im.ref}" width="${im.width}"${h} alt="${esc(alt)}" ` +
      `style="display:block;border:0;outline:none;text-decoration:none;width:${im.width}px;${hs}${r}${extra}">`
    );
  }

  function inlineImg(im, alt) {
    return (
      `<img src="${im.ref}" width="${im.width}" height="${im.height}" alt="${esc(alt)}" ` +
      `style="display:inline-block;vertical-align:middle;border:0;outline:none;width:${im.width}px;height:${im.height}px;margin-right:6px;">`
    );
  }

  function hr(c, { width = '100%', thickness, color, style } = {}) {
    const s = c.s;
    const t = thickness || s.dividerWidth;
    const w = width === '100%' ? 'width="100%" style="border-collapse:collapse;width:100%;"' : `width="${width}" style="border-collapse:collapse;width:${width}px;"`;
    return (
      `<table ${T} ${w}><tr><td height="1" style="border-top:${t}px ${style || s.dividerStyle} ${color || s.dividerColor};` +
      'font-size:1px;line-height:1px;height:1px;">&nbsp;</td></tr></table>'
    );
  }

  function sepHtml(c, color) {
    return `<span style="color:${color || c.s.dividerColor};">&nbsp;${esc(c.s.separator)}&nbsp;</span>`;
  }

  function nameRows(c, o = {}) {
    const { sig, st } = c;
    const p = sig.person;
    const rows = [];
    if (trim(p.fullName)) rows.push(R(`<span style="${st.name(o.nameColor)}">${esc(trim(p.fullName))}</span>`));
    const tl = [p.title, p.department].map(trim).filter(Boolean).map(esc).join(sepHtml(c, o.sepColor));
    if (tl) rows.push(R(`<span style="${o.titleStyle || st.title(o.titleColor)}">${tl}</span>`, rows.length ? 'padding-top:3px;' : ''));
    if (o.company !== false) rows.push(...companyRows(c, rows.length > 0));
    return rows;
  }

  function companyRows(c, pad) {
    const co = c.sig.company;
    const rows = [];
    if (trim(co.name)) rows.push(R(`<span style="${c.st.company}">${esc(trim(co.name))}</span>`, pad ? 'padding-top:3px;' : ''));
    if (trim(co.slogan)) rows.push(R(`<span style="${c.st.slogan}">${esc(trim(co.slogan))}</span>`, pad || rows.length ? 'padding-top:1px;' : ''));
    return rows;
  }

  function contactValue(c, ct, color) {
    const href = contactHref(ct);
    const text = ct.type === 'website' ? displayUrl(ct.value) : trim(ct.value);
    const linkStyle = `color:${color || c.s.linkColor};text-decoration:none;`;
    return href ? `<a href="${esc(href)}" target="_blank" style="${linkStyle}">${esc(text)}</a>` : `<span style="color:${color || c.s.textColor};">${esc(text)}</span>`;
  }

  function labelSpan(c, ct, color) {
    const label = trim(ct.label);
    if (!label) return '';
    return `<span style="font-family:${c.s.fontFamily};font-size:${c.s.fontSize}px;font-weight:700;color:${color || c.s.primaryColor};">${esc(label)}</span>`;
  }

  function contactsBlock(c, o = {}) {
    const { s, contacts, contactIcons } = c;
    if (!contacts.length) return '';
    const layout = o.layout || s.contactLayout;
    const mode = s.labelMode;

    if (layout === 'inline') {
      const items = contacts.map((ct, i) => {
        let lead = '';
        if (mode === 'icon' && contactIcons[i]) lead = inlineImg(contactIcons[i], ct.label || ct.type);
        else if (mode === 'text' && trim(ct.label)) lead = labelSpan(c, ct, o.labelColor) + '&nbsp;';
        const nowrap = ct.type === 'address' ? '' : 'white-space:nowrap;';
        return `<span style="${nowrap}">${lead}${contactValue(c, ct, o.color)}</span>`;
      });
      const sep = `<span style="color:${s.dividerColor};">&nbsp;&nbsp;${esc(s.separator)}&nbsp;&nbsp;</span>`;
      return stack([R(items.join(sep), `${c.st.base}${o.color ? `color:${o.color};` : ''}`)]);
    }

    const rows = contacts.map((ct, i) => {
      const pad = i ? `padding-top:${s.rowGap}px;` : '';
      let lead = '';
      if (mode === 'icon' && contactIcons[i]) {
        lead = `<td valign="middle" width="${contactIcons[i].width}" style="${pad}padding-right:8px;width:${contactIcons[i].width}px;">${imgTag(contactIcons[i], ct.label || ct.type)}</td>`;
      } else if (mode === 'text') {
        lead = `<td valign="top" style="${pad}padding-right:8px;${c.st.base}white-space:nowrap;">${labelSpan(c, ct, o.labelColor)}</td>`;
      }
      return `<tr>${lead}<td valign="middle" style="${pad}${c.st.base}">${contactValue(c, ct, o.color)}</td></tr>`;
    });
    return `<table ${T} style="border-collapse:collapse;">${rows.join('')}</table>`;
  }

  function socialBlock(c) {
    const { s, socials, socialIcons } = c;
    if (!socials.length) return '';
    if (s.socialStyle === 'icon') {
      const gap = Math.max(4, Math.round(s.socialSize * 0.3));
      const cells = socials.map((x, i) => {
        const title = gfx.socialMeta(x.network).title;
        const pad = i < socials.length - 1 ? `padding-right:${gap}px;` : '';
        return `<td valign="middle" style="${pad}">${link(socialHref(x), imgTag(socialIcons[i], title))}</td>`;
      });
      return `<table ${T} style="border-collapse:collapse;"><tr>${cells.join('')}</tr></table>`;
    }
    const color = s.socialColorMode === 'custom' ? s.socialColor : s.primaryColor;
    const links = socials.map((x) => link(socialHref(x), esc(gfx.socialMeta(x.network).title), `color:${color};font-weight:700;`));
    return stack([R(links.join(sepHtml(c)), c.st.base)]);
  }

  function logoHtml(c) {
    if (!c.logo) return '';
    const href = c.sig.images.logo.link || (c.sig.contacts.find((x) => x.type === 'website' && trim(x.value)) || {}).value;
    return link(href ? normUrl(href) : '', imgTag(c.logo, trim(c.sig.company.name) || 'Logo'));
  }

  function photoHtml(c) {
    return c.photo ? imgTag(c.photo, trim(c.sig.person.fullName) || 'Fotoğraf') : '';
  }

  const TEMPLATES = {
    klasik(c) {
      const { s } = c;
      const leftIsPhoto = !!c.photo;
      const left = leftIsPhoto ? photoHtml(c) : logoHtml(c);
      const rows = [
        ...nameRows(c),
        R(contactsBlock(c), `padding-top:${c.gb}px;`),
        R(socialBlock(c), `padding-top:${c.gb}px;`),
        leftIsPhoto ? R(logoHtml(c), `padding-top:${c.gb + 2}px;`) : '',
      ];
      const divider = left && s.dividerShow ? `border-left:${s.dividerWidth}px ${s.dividerStyle} ${s.dividerColor};` : '';
      return (
        `<table ${T} style="border-collapse:collapse;"><tr>` +
        (left ? `<td valign="${s.verticalAlign}" style="padding-right:${s.spacing}px;">${left}</td>` : '') +
        `<td valign="${s.verticalAlign}" style="${divider}padding-left:${left ? s.spacing : 0}px;">${stack(rows)}</td>` +
        '</tr></table>'
      );
    },

    dikey(c) {
      const { s } = c;
      const rows = [
        c.photo ? R(photoHtml(c), `padding-bottom:${c.gb}px;`) : '',
        ...nameRows(c),
        s.dividerShow ? R(hr(c), `padding-top:${c.gb}px;`) : '',
        R(contactsBlock(c), `padding-top:${c.gb}px;`),
        R(socialBlock(c), `padding-top:${c.gb}px;`),
        R(logoHtml(c), `padding-top:${c.gb + 4}px;`),
      ];
      return stack(rows);
    },

    modern(c) {
      const { s } = c;
      const titleStyle =
        `font-family:${s.fontFamily};font-size:${Math.max(10, s.titleSize - 2)}px;line-height:1.4;` +
        `letter-spacing:1.5px;text-transform:uppercase;font-weight:700;color:${s.primaryColor};`;
      const info = [
        ...nameRows(c, { titleStyle }),
        s.dividerShow ? R(hr(c, { width: 40, thickness: Math.max(2, s.dividerWidth + 1), style: 'solid' }), `padding-top:${c.gb}px;`) : '',
        R(contactsBlock(c), `padding-top:${c.gb}px;`),
      ];
      const main =
        `<table ${T} style="border-collapse:collapse;"><tr>` +
        (c.photo ? `<td valign="top" style="padding-right:${s.spacing}px;">${photoHtml(c)}</td>` : '') +
        `<td valign="top">${stack(info)}</td></tr></table>`;
      const logo = logoHtml(c);
      const social = socialBlock(c);
      let bottom = '';
      if (logo || social) {
        const line = mix(s.dividerColor, '#ffffff', 0.72);
        bottom =
          `<table ${T} width="100%" style="border-collapse:collapse;width:100%;"><tr>` +
          `<td valign="middle" style="border-top:1px solid ${line};padding-top:${c.gb}px;">${logo}</td>` +
          `<td valign="middle" align="right" style="border-top:1px solid ${line};padding-top:${c.gb}px;padding-left:${s.spacing}px;">${social}</td>` +
          '</tr></table>';
      }
      return stack([R(main), R(bottom, `padding-top:${c.gb}px;`)]);
    },

    kartvizit(c) {
      const { s } = c;
      const info = stack([...nameRows(c), R(contactsBlock(c), `padding-top:${c.gb}px;`), R(socialBlock(c), `padding-top:${c.gb}px;`)]);
      const logo = logoHtml(c);
      const inner =
        `<table ${T} style="border-collapse:collapse;"><tr>` +
        (c.photo ? `<td valign="${s.verticalAlign}" style="padding-right:${s.spacing}px;">${photoHtml(c)}</td>` : '') +
        `<td valign="${s.verticalAlign}">${info}</td>` +
        (logo ? `<td valign="top" align="right" style="padding-left:${Math.round(s.spacing * 1.5)}px;">${logo}</td>` : '') +
        '</tr></table>';
      const accent = s.dividerShow ? `border-left:${Math.max(3, s.dividerWidth + 2)}px solid ${s.primaryColor};` : '';
      return (
        `<table ${T} bgcolor="${s.cardBackground}" style="border-collapse:separate;background-color:${s.cardBackground};${accent}border-radius:6px;">` +
        `<tr><td style="padding:${s.spacing}px ${s.spacing + 6}px;">${inner}</td></tr></table>`
      );
    },

    serit(c) {
      const { s } = c;
      const hc = s.headerTextColor;
      const soft = mix(hc, s.primaryColor, 0.18);
      const head = nameRows(c, { nameColor: hc, titleColor: soft, sepColor: soft, company: false });
      const header =
        `<table ${T} width="100%" style="border-collapse:collapse;width:100%;"><tr>` +
        (c.photo ? `<td valign="middle" width="${c.photo.width}" style="padding-right:${Math.round(s.spacing * 0.75)}px;">${photoHtml(c)}</td>` : '') +
        `<td valign="middle">${stack(head.length ? head : [R('&nbsp;')])}</td></tr></table>`;
      const comp = companyRows(c, false);
      const body = [
        ...comp,
        R(contactsBlock(c), comp.length ? `padding-top:${c.gb}px;` : ''),
        R(socialBlock(c), `padding-top:${c.gb}px;`),
      ];
      const logo = logoHtml(c);
      const bodyTable =
        `<table ${T} width="100%" style="border-collapse:collapse;width:100%;"><tr>` +
        `<td valign="top">${stack(body)}</td>` +
        (logo ? `<td valign="middle" align="right" style="padding-left:${s.spacing}px;">${logo}</td>` : '') +
        '</tr></table>';
      const border = mix(s.primaryColor, '#ffffff', 0.8);
      return (
        `<table ${T} style="border-collapse:separate;">` +
        `<tr><td bgcolor="${s.primaryColor}" style="background-color:${s.primaryColor};padding:${c.gb + 3}px ${s.spacing}px;border-radius:6px 6px 0 0;">${header}</td></tr>` +
        `<tr><td style="padding:${c.gb + 3}px ${s.spacing}px;border:1px solid ${border};border-top:0;border-radius:0 0 6px 6px;">${bodyTable}</td></tr>` +
        '</table>'
      );
    },

    minimal(c) {
      const { s, st, sig } = c;
      const p = sig.person;
      const co = sig.company;
      const first = [];
      if (trim(p.fullName)) first.push(`<span style="${st.name()}">${esc(trim(p.fullName))}</span>`);
      const tl = [p.title, p.department].map(trim).filter(Boolean).map(esc).join(', ');
      if (tl) first.push(`<span style="${st.title()}">${tl}</span>`);
      const second = [];
      if (trim(co.name)) second.push(`<span style="${st.company}">${esc(trim(co.name))}</span>`);
      if (trim(co.slogan)) second.push(`<span style="${st.slogan}">${esc(trim(co.slogan))}</span>`);
      const rows = [
        R(first.join(sepHtml(c))),
        R(second.join(sepHtml(c)), first.length ? 'padding-top:2px;' : ''),
        R(contactsBlock(c, { layout: 'inline' }), `padding-top:${Math.round(c.gb * 0.6)}px;`),
        R(socialBlock(c), `padding-top:${Math.round(c.gb * 0.6)}px;`),
        R(logoHtml(c), `padding-top:${c.gb}px;`),
      ];
      return stack(rows);
    },
  };

  function footer(c) {
    const { sig, s } = c;
    const rows = [];
    const pad = `padding-top:${c.gb + 6}px;`;
    const cta = sig.cta;
    if (cta.enabled && trim(cta.text)) {
      const btn =
        `<table ${T} style="border-collapse:separate;"><tr>` +
        `<td bgcolor="${cta.bg}" style="background-color:${cta.bg};border-radius:${cta.radius}px;">` +
        `<a href="${esc(normUrl(cta.url) || '#')}" target="_blank" style="display:inline-block;padding:8px 18px;font-family:${s.fontFamily};` +
        `font-size:${s.fontSize}px;line-height:1.2;font-weight:700;color:${cta.color};text-decoration:none;border-radius:${cta.radius}px;">${esc(trim(cta.text))}</a>` +
        '</td></tr></table>';
      rows.push(R(btn, pad));
    }
    if (c.banner) {
      const href = normUrl(sig.images.banner.link);
      rows.push(R(link(href, imgTag(c.banner, trim(sig.company.name) || 'Afiş', 'max-width:100%;')), pad));
    }
    const d = sig.disclaimer;
    if (d.enabled && trim(d.text)) {
      rows.push(R(`<span style="font-family:${s.fontFamily};font-size:${d.size}px;line-height:1.45;color:${d.color};">${escNl(trim(d.text))}</span>`, pad));
    }
    return rows.join('');
  }

  function plainText(sig) {
    const lines = [];
    const p = sig.person;
    const co = sig.company;
    if (trim(p.fullName)) lines.push(trim(p.fullName));
    const tl = [p.title, p.department].map(trim).filter(Boolean).join(' | ');
    if (tl) lines.push(tl);
    if (trim(co.name)) lines.push(trim(co.name));
    if (trim(co.slogan)) lines.push(trim(co.slogan));
    const contacts = sig.contacts.filter((x) => x.visible !== false && trim(x.value));
    if (contacts.length) {
      lines.push('');
      for (const ct of contacts) {
        const label = trim(ct.label) || D.CONTACT_TYPES[ct.type].name;
        lines.push(`${label}: ${trim(ct.value)}`);
      }
    }
    const socials = sig.socials.filter((x) => trim(x.url));
    if (socials.length) {
      lines.push('');
      for (const x of socials) lines.push(`${gfx.socialMeta(x.network).title}: ${socialHref(x)}`);
    }
    if (sig.cta.enabled && trim(sig.cta.text) && trim(sig.cta.url)) {
      lines.push('', `${trim(sig.cta.text)}: ${normUrl(sig.cta.url)}`);
    }
    if (sig.disclaimer.enabled && trim(sig.disclaimer.text)) lines.push('', trim(sig.disclaimer.text));
    return lines.join('\n');
  }

  async function build(sig, opts = {}) {
    const s = sig.style;
    const warnings = [];
    const assets = new Map();
    const baseUrl = trim(sig.hosting && sig.hosting.baseUrl).replace(/\/+$/, '');
    let mode = opts.mode || 'embed';
    if (mode === 'hosted' && !baseUrl) mode = 'embed';

    const use = (im) => {
      if (!im) return null;
      if (im.remote) return { ...im, ref: esc(im.src) };
      assets.set(im.name, im.src);
      return { ...im, ref: `{{asset:${im.name}}}` };
    };
    const safe = (promise, label) =>
      promise.catch(() => {
        warnings.push(`${label} yüklenemedi; imzaya eklenmedi.`);
        return null;
      });

    const im = sig.images;
    const usesPhoto = sig.template !== 'minimal';
    const [logo, photo, banner] = await Promise.all([
      trim(im.logo.src) ? safe(gfx.scaled(trim(im.logo.src), im.logo.width, 'logo'), 'Logo') : null,
      usesPhoto && trim(im.photo.src) ? safe(gfx.photo(trim(im.photo.src), im.photo.size, im.photo.shape), 'Fotoğraf') : null,
      trim(im.banner.src) ? safe(gfx.scaled(trim(im.banner.src), im.banner.width, 'afis'), 'Afiş') : null,
    ]);

    const contacts = sig.contacts.filter((x) => x.visible !== false && trim(x.value));
    const contactIcons =
      s.labelMode === 'icon'
        ? await Promise.all(
            contacts.map((x) =>
              gfx.contactIcon(x.icon || D.CONTACT_TYPES[x.type].icon, { shape: s.iconShape, color: s.iconColor, size: s.iconSize })
            )
          )
        : [];

    const socials = sig.socials.filter((x) => trim(x.url));
    const socialColor = (network) => {
      if (s.socialColorMode === 'primary') return s.primaryColor;
      if (s.socialColorMode === 'custom') return s.socialColor;
      return gfx.socialMeta(network).hex || s.primaryColor;
    };
    const socialIcons =
      s.socialStyle === 'icon'
        ? await Promise.all(socials.map((x) => gfx.socialIcon(x.network, { shape: s.socialShape, size: s.socialSize, color: socialColor(x.network) })))
        : [];

    const ff = s.fontFamily;
    const c = {
      sig,
      s,
      gb: Math.round(s.spacing * 0.6),
      logo: use(logo),
      photo: use(photo),
      banner: use(banner),
      contacts,
      contactIcons: contactIcons.map(use),
      socials,
      socialIcons: socialIcons.map(use),
      st: {
        base: `font-family:${ff};font-size:${s.fontSize}px;line-height:${s.lineHeight};color:${s.textColor};`,
        name: (color) =>
          `font-family:${ff};font-size:${s.nameSize}px;line-height:1.25;font-weight:${s.nameWeight};color:${color || s.nameColor};` +
          (s.nameUppercase ? 'text-transform:uppercase;letter-spacing:1px;' : ''),
        title: (color) => `font-family:${ff};font-size:${s.titleSize}px;line-height:1.4;color:${color || s.titleColor};`,
        company: `font-family:${ff};font-size:${s.fontSize}px;line-height:1.4;font-weight:700;color:${s.primaryColor};`,
        slogan: `font-family:${ff};font-size:${Math.max(10, s.fontSize - 1)}px;line-height:1.4;font-style:italic;color:${s.titleColor};`,
      },
    };

    const tpl = TEMPLATES[sig.template] || TEMPLATES.klasik;
    const raw =
      `<table ${T} style="border-collapse:collapse;max-width:${s.maxWidth}px;font-family:${ff};">` +
      `<tr><td style="padding:0;">${tpl(c)}</td></tr>${footer(c)}</table>`;

    const html = raw.replace(TOKEN_RE, (_m, name) => {
      if (mode === 'hosted') return esc(`${baseUrl}/${name}`);
      if (mode === 'files') return `${ASSET_DIR_TOKEN}/${name}`;
      return assets.get(name);
    });

    return {
      html,
      text: plainText(sig),
      assets: [...assets].map(([name, dataUrl]) => ({ name, dataUrl })),
      warnings,
      mode,
    };
  }

  I.render = { build, plainText, normUrl, mix, esc, ASSET_DIR_TOKEN };
})();
