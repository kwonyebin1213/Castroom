import { readFile, readdir, writeFile } from 'node:fs/promises';
const read = (path) => readFile(new URL('../' + path, import.meta.url));
const assets = {};
for (const id of ['01', '02', '03', '04', '05']) {
  assets[id] = (await read('worker/assets/' + id + '.jpg')).toString('base64');
}
const artwork = {};
for (const name of (await readdir(new URL('../worker/assets/', import.meta.url))).filter(name => name.endsWith('.webp'))) {
  artwork[name] = (await read('worker/assets/' + name)).toString('base64');
}
const source = await read('worker/index.js');
const html = await read('worker/studio.html');
await writeFile(new URL('../dist/server/index.js', import.meta.url),
  'const artwork = ' + JSON.stringify(artwork) + ';\nconst assets = ' + JSON.stringify(assets) + ';\nconst html = ' + JSON.stringify(html.toString()) + ';\n' + source);
