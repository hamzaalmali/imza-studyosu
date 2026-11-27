const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const dataFile = () => path.join(app.getPath('userData'), 'imza-verileri.json');
const backupFile = () => dataFile() + '.bak';

function readJson(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function load() {
  const main = readJson(dataFile());
  if (main) {
    try {
      fs.copyFileSync(dataFile(), backupFile());
    } catch {}
    return main;
  }
  return readJson(backupFile());
}

let queue = Promise.resolve();

function save(state) {
  const json = JSON.stringify(state);
  queue = queue.then(async () => {
    const file = dataFile();
    const tmp = file + '.tmp';
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(tmp, json, 'utf8');
    await fs.promises.rename(tmp, file);
  });
  return queue;
}

module.exports = { load, save, dataFile };
