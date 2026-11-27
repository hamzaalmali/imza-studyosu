const fs = require('fs');
const path = require('path');

const ASSET_DIR_TOKEN = '__IMZA_ASSET_DIR__';

function safeFileName(name, fallback = 'imza') {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 80);
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
  return cleaned && !reserved.test(cleaned) ? cleaned : fallback;
}

const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' };

function asciiSlug(name) {
  return String(name || '')
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (ch) => TR_MAP[ch])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function dataUrlToBuffer(dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl || '');
  if (!m) throw new Error('Geçersiz görsel verisi');
  return m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
}

async function writeAssets(dir, assets) {
  await fs.promises.mkdir(dir, { recursive: true });
  for (const a of assets || []) {
    const name = path.basename(a.name);
    await fs.promises.writeFile(path.join(dir, name), dataUrlToBuffer(a.dataUrl));
  }
}

function htmlDocument(title, bodyHtml) {
  return (
    '<!DOCTYPE html>\n<html lang="tr">\n<head>\n' +
    '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    `<title>${String(title).replace(/[<>&]/g, '')}</title>\n` +
    '</head>\n<body style="margin:0;padding:16px;background:#ffffff;">\n' +
    bodyHtml +
    '\n</body>\n</html>\n'
  );
}

const BOM = '\ufeff';

function outlookSignaturesDir() {
  const appData = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
  return path.join(appData, 'Microsoft', 'Signatures');
}

async function installOutlook({ name, html, text, assets }) {
  if (process.platform !== 'win32') {
    throw new Error('Outlook otomatik kurulumu yalnızca Windows\'ta çalışır.');
  }
  const dir = outlookSignaturesDir();
  const base = safeFileName(name, 'Imza');
  const filesDirName = `${asciiSlug(base) || 'Imza'}_files`;
  const filesDir = path.join(dir, filesDirName);

  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.rm(filesDir, { recursive: true, force: true });
  if (assets && assets.length) await writeAssets(filesDir, assets);

  const finalHtml = html.split(ASSET_DIR_TOKEN).join(filesDirName);
  await fs.promises.writeFile(path.join(dir, `${base}.htm`), BOM + htmlDocument(base, finalHtml), 'utf8');
  await fs.promises.writeFile(path.join(dir, `${base}.txt`), BOM + (text || ''), 'utf8');
  return { dir, name: base };
}

module.exports = {
  ASSET_DIR_TOKEN,
  safeFileName,
  writeAssets,
  htmlDocument,
  outlookSignaturesDir,
  installOutlook,
};
