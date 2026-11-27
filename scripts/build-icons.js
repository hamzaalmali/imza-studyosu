#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const lucideDir = path.join(root, 'node_modules', 'lucide-static', 'icons');
const simpleDir = path.join(root, 'node_modules', 'simple-icons', 'icons');

const LUCIDE = [
  'phone', 'smartphone', 'mail', 'globe', 'map-pin', 'printer', 'link', 'calendar', 'building-2',
  'user', 'briefcase', 'message-circle', 'clock', 'headset', 'send', 'star', 'award', 'at-sign', 'house',
  'plus', 'copy', 'trash-2', 'files', 'download', 'upload', 'chevron-up', 'chevron-down', 'chevron-right',
  'eye', 'eye-off', 'monitor', 'sun', 'moon', 'check', 'x', 'settings', 'layers', 'users', 'image',
  'palette', 'type', 'sparkles', 'file-code', 'file-text', 'folder-open', 'clipboard-copy', 'mail-plus',
  'pencil', 'info', 'circle-alert', 'triangle-alert', 'share-2', 'save', 'layout-template', 'import',
  'file-up', 'file-down', 'external-link', 'badge-check', 'text-cursor-input',
];

const SOCIAL = [
  'x', 'instagram', 'facebook', 'youtube', 'tiktok', 'github', 'whatsapp', 'telegram',
  'threads', 'bluesky', 'behance', 'dribbble', 'medium', 'pinterest',
];

const si = require('simple-icons');

function lucideInner(name) {
  const svg = fs.readFileSync(path.join(lucideDir, `${name}.svg`), 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '');
  return inner.replace(/\s*\n\s*/g, '').replace(/\s+\/>/g, '/>').trim();
}

function simpleIcon(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = si[key];
  if (!icon) throw new Error(`simple-icons içinde bulunamadı: ${slug}`);
  return { title: icon.title, hex: icon.hex, path: icon.path };
}

const out = { lucide: {}, social: {} };
for (const n of LUCIDE) out.lucide[n] = lucideInner(n);
for (const s of SOCIAL) out.social[s] = simpleIcon(s);

out.social.linkedin = {
  title: 'LinkedIn',
  hex: '0A66C2',
  path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z',
};

const file = path.join(root, 'src', 'renderer', 'js', 'icon-data.js');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  'window.Imza = window.Imza || {};\n' +
    'window.Imza.ICON_DATA = ' + JSON.stringify(out, null, 0) + ';\n'
);
console.log(`Yazıldı: ${path.relative(root, file)} (${LUCIDE.length} lucide, ${Object.keys(out.social).length} sosyal)`);
