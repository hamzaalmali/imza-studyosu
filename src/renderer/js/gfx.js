(function () {
  const I = (window.Imza = window.Imza || {});
  const DATA = I.ICON_DATA;
  const SCALE = 2;

  const cache = new Map();
  const hashCache = new Map();

  function hash(str) {
    if (hashCache.has(str)) return hashCache.get(str);
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    const out = (h >>> 0).toString(36);
    if (hashCache.size > 200) hashCache.clear();
    hashCache.set(str, out);
    return out;
  }

  const isData = (src) => /^data:/i.test(src || '');

  function loadImage(src, timeout = 6000) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const t = setTimeout(() => {
        img.src = '';
        reject(new Error('Görsel yüklenemedi (zaman aşımı)'));
      }, timeout);
      img.onload = () => {
        clearTimeout(t);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(t);
        reject(new Error('Görsel yüklenemedi'));
      };
      img.src = src;
    });
  }

  function naturalSize(img) {
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (!w || !h) {
      w = 800;
      h = 400;
    }
    return { w, h };
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function hasAlpha(ctx, w, h) {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
    return false;
  }

  function exportCanvas(c, { forcePng = false } = {}) {
    const ctx = c.getContext('2d');
    if (forcePng || hasAlpha(ctx, c.width, c.height)) return { src: c.toDataURL('image/png'), ext: 'png' };
    return { src: c.toDataURL('image/jpeg', 0.92), ext: 'jpg' };
  }

  function drawHighQuality(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  async function importFile(file, kind) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Lütfen bir görsel dosyası seçin (PNG, JPG, SVG, GIF, WEBP).');
    if (file.size > 25 * 1024 * 1024) throw new Error('Görsel çok büyük (en fazla 25 MB).');
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Dosya okunamadı'));
      r.readAsDataURL(file);
    });
    return normalizeDataUrl(dataUrl, kind);
  }

  async function normalizeDataUrl(dataUrl, kind) {
    const img = await loadImage(dataUrl);
    const { w, h } = naturalSize(img);
    const max = kind === 'photo' ? 600 : kind === 'banner' ? 1400 : 900;
    const k = Math.min(1, max / Math.max(w, h));
    const c = canvas(w * k, h * k);
    drawHighQuality(c.getContext('2d'), img, 0, 0, w, h, 0, 0, c.width, c.height);
    return exportCanvas(c).src;
  }

  async function scaled(src, width, prefix) {
    width = Math.max(10, Math.round(width));
    const key = `s|${hash(src)}|${width}`;
    if (cache.has(key)) return cache.get(key);
    let out;
    if (isData(src)) {
      const img = await loadImage(src);
      const { w, h } = naturalSize(img);
      const height = Math.round((width * h) / w);
      const pw = Math.max(width, Math.min(w, width * SCALE));
      const c = canvas(pw, (pw * h) / w);
      drawHighQuality(c.getContext('2d'), img, 0, 0, w, h, 0, 0, c.width, c.height);
      const ex = exportCanvas(c);
      out = { src: ex.src, width, height, name: `${prefix}-${hash(src)}-${width}.${ex.ext}` };
    } else {
      let height = null;
      try {
        const img = await loadImage(src, 4000);
        const { w, h } = naturalSize(img);
        height = Math.round((width * h) / w);
      } catch {}
      out = { src, width, height, remote: true };
    }
    cache.set(key, out);
    return out;
  }

  function shapePath(ctx, shape, size) {
    ctx.beginPath();
    if (shape === 'circle') ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    else if (shape === 'rounded') ctx.roundRect(0, 0, size, size, size * 0.2);
    else ctx.rect(0, 0, size, size);
    ctx.closePath();
  }

  async function photo(src, size, shape) {
    size = Math.round(size);
    const key = `p|${hash(src)}|${size}|${shape}`;
    if (cache.has(key)) return cache.get(key);
    let out;
    if (isData(src)) {
      const img = await loadImage(src);
      const { w, h } = naturalSize(img);
      const px = size * SCALE;
      const c = canvas(px, px);
      const ctx = c.getContext('2d');
      shapePath(ctx, shape, px);
      ctx.clip();
      const side = Math.min(w, h);
      const sx = (w - side) / 2;
      const sy = h > w ? (h - side) * 0.3 : (h - side) / 2;
      drawHighQuality(ctx, img, sx, sy, side, side, 0, 0, px, px);
      const ex = exportCanvas(c, { forcePng: shape !== 'square' });
      out = { src: ex.src, width: size, height: size, radius: 0, name: `foto-${hash(src)}-${shape}-${size}.${ex.ext}` };
    } else {
      const radius = shape === 'circle' ? Math.round(size / 2) : shape === 'rounded' ? Math.round(size * 0.2) : 0;
      out = { src, width: size, height: size, radius, remote: true };
    }
    cache.set(key, out);
    return out;
  }

  function hex(color) {
    return String(color || '#000000').replace('#', '').toLowerCase();
  }

  function iconSvg({ glyph, stroke, shape, color, px }) {
    let bg = '';
    if (shape === 'circle') bg = `<circle cx="12" cy="12" r="12" fill="${color}"/>`;
    else if (shape === 'rounded') bg = `<rect width="24" height="24" rx="5" fill="${color}"/>`;
    else if (shape === 'square') bg = `<rect width="24" height="24" fill="${color}"/>`;
    const plain = shape === 'plain';
    const fg = plain ? color : '#ffffff';
    const k = plain ? 1 : stroke ? 0.56 : 0.54;
    const o = 12 - 12 * k;
    const paint = stroke
      ? `fill="none" stroke="${fg}" stroke-width="${plain ? 2.1 : 2.6}" stroke-linecap="round" stroke-linejoin="round"`
      : `fill="${fg}"`;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${px}" height="${px}">` +
      bg +
      `<g transform="translate(${o} ${o}) scale(${k})" ${paint}>${glyph}</g></svg>`
    );
  }

  async function rasterSvg(svg, px) {
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const c = canvas(px, px);
    c.getContext('2d').drawImage(img, 0, 0, px, px);
    return c.toDataURL('image/png');
  }

  async function makeIcon(kind, name, glyph, stroke, shape, color, size) {
    const key = `i|${kind}|${name}|${shape}|${color}|${size}`;
    if (cache.has(key)) return cache.get(key);
    const px = size * 3;
    const src = await rasterSvg(iconSvg({ glyph, stroke, shape, color, px }), px);
    const out = { src, width: size, height: size, name: `${kind}-${name}-${shape}-${hex(color)}-${size}.png` };
    cache.set(key, out);
    return out;
  }

  function contactIcon(name, { shape, color, size }) {
    const glyph = DATA.lucide[name] || DATA.lucide.link;
    return makeIcon('ikon', name, glyph, true, shape, color, size);
  }

  function socialMeta(network) {
    if (network === 'website') return { title: 'Web', hex: null, glyph: DATA.lucide.globe, stroke: true };
    const d = DATA.social[network];
    if (!d) return { title: network, hex: null, glyph: DATA.lucide.link, stroke: true };
    return { title: d.title, hex: '#' + d.hex, glyph: `<path d="${d.path}"/>`, stroke: false };
  }

  function socialIcon(network, { shape, color, size }) {
    const m = socialMeta(network);
    return makeIcon('sosyal', network, m.glyph, m.stroke, shape, color, size);
  }

  function ui(name, size = 16, cls = '') {
    const inner = DATA.lucide[name] || '';
    return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  function uiSocial(network, size = 16) {
    const m = socialMeta(network);
    if (m.stroke) return ui(network === 'website' ? 'globe' : 'link', size);
    return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${m.hex}" aria-hidden="true"><path d="${DATA.social[network].path}"/></svg>`;
  }

  I.gfx = { hash, isData, loadImage, importFile, normalizeDataUrl, scaled, photo, contactIcon, socialIcon, socialMeta, ui, uiSocial };
})();
