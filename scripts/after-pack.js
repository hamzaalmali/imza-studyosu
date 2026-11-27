const fs = require('fs');
const path = require('path');

const DISPLAY_NAME = 'İmza Stüdyosu';

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const resources = path.join(appPath, 'Contents', 'Resources');
  const strings = `CFBundleName = "${DISPLAY_NAME}";\nCFBundleDisplayName = "${DISPLAY_NAME}";\n`;
  for (const lang of ['tr', 'en', 'Base']) {
    const dir = path.join(resources, `${lang}.lproj`);
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(path.join(dir, 'InfoPlist.strings'), strings, 'utf8');
  }
};
