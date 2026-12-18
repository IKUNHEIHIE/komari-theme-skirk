import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { dirname } from 'node:path';
import assert from 'node:assert/strict';

const read = (file) => readFileSync(file, 'utf8');
const { version } = JSON.parse(read('komari-theme.json'));
assert.equal(version, JSON.parse(read('package.json')).version);
assert.match(version, /^\d+\.\d+\.\d+$/);
const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);
const files = new Map(),
  names = new Map();
for (const file of readdirSync('src/static', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = (file.parentPath + '/' + file.name).replaceAll('\\', '/').replace(/^src\/static\//, '');
  const data = readFileSync('src/static/' + path);
  const name = /^(?:day|night|banner|skirk-varhan|skirk-mareboshi).*\.webp$/.test(path)
    ? path.replace('.webp', '-' + hash(data) + '.webp')
    : path;
  if (path !== name) names.set(path, name);
  files.set(name, data);
}
async function bundle(entry, extra) {
  const result = await build({
    entryPoints: [entry],
    write: false,
    charset: 'utf8',
    bundle: true,
    minify: true,
    target: 'es2022',
    ...extra,
  });
  let text = result.outputFiles[0].text;
  for (const [from, to] of names) text = text.replaceAll(from, to);
  return Buffer.from(text);
}
files.set('app.js', await bundle('src/app.js', { format: 'esm' }));
files.set('glass-worker.js', await bundle('src/effects/glass-worker.js', { format: 'iife' }));
files.set('theme.css', await bundle('src/styles/index.css', { external: ['*.woff2', '*.webp'] }));
// Keep the appearance decision ahead of the splash, without a parser-blocking request.
const { code: daylight } = await transform(read('src/effects/daylight.js'), {
  minify: true,
  charset: 'utf8',
  target: 'es2022',
});
const core = readdirSync('src/static/fonts').find((f) => f.startsWith('core-'));
assert(core);
const fingerprint = hash(JSON.stringify([...files.keys()].sort().map((k) => [k, hash(files.get(k))])));
const folder = 'starfall-' + version + '-' + fingerprint;
const template = read('src/index.html')
  .replace('{{core}}', core)
  .replace('{{daylight}}', () => daylight)
  .replace('{{banner}}', names.get('banner.webp'));
for (const root of ['dist', 'docs']) {
  const preview = root === 'docs';
  const base = (preview ? './' : '/') + 'assets/' + folder + '/';
  let html = template.replaceAll('{{base}}', base);
  if (preview)
    html = html
      .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-preview>')
      .replace('<title>Komari Monitor', '<title>Skirk · Komari 液态玻璃主题')
      .replace('A simple server monitor tool.', 'Skirk · 示例数据预览');
  assert(!html.includes('{{'));
  const assets = root + '/assets';
  mkdirSync(assets, { recursive: true });
  for (const [path, data] of files) {
    const file = assets + '/' + folder + '/' + path;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
  writeFileSync(root + '/index.html', html);
  // Only prune previously generated directories in this checkout.
  for (const name of readdirSync(assets)) {
    if (name !== folder && /^starfall-\d+\.\d+\.\d+-[a-f0-9]{16}$/.test(name))
      rmSync(assets + '/' + name, { recursive: true });
  }
  if (preview) {
    writeFileSync('docs/.nojekyll', '');
    cpSync('preview.png', 'docs/preview.png');
  }
}
console.log(folder, files.size, 'assets per target');
