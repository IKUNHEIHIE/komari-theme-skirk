import test from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

test('Pages and Komari share a complete, content-addressed bundle', () => {
  const index = readFileSync('dist/index.html', 'utf8');
  const directory = index.match(/assets\/(starfall-[\d.]+-[a-f\d]{16})\//)[1];
  const root = 'dist/assets/' + directory + '/';
  const demo = readFileSync('docs/index.html', 'utf8');
  assert(!index.includes('data-preview'));
  assert(demo.includes('data-preview'));
  assert(demo.includes('./assets/' + directory + '/app.js'));
  assert(!demo.includes('"/assets/'));
  const paths = readdirSync(root, { recursive: true }).filter((path) => statSync(root + path).isFile());
  for (const path of paths) {
    const data = readFileSync(root + path);
    assert(data.equals(readFileSync('docs/assets/' + directory + '/' + path)), path);
    const match = path.match(/-([a-f0-9]{12,16})\.(woff2|webp)$/);
    if (match) assert(createHash('sha256').update(data).digest('hex').startsWith(match[1]));
  }
  for (const [, path] of index.matchAll(/(?:href|src)="\/([^"]+)"/g))
    assert(statSync('dist/' + path).isFile());
  for (const [, path] of readFileSync(root + 'theme.css', 'utf8').matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (!path.startsWith('data:')) assert(paths.includes(path), path);
  }
  assert.equal(paths.filter((f) => f.startsWith('flags/') && f.endsWith('.svg')).length, 257);
  for (const [pattern, budget] of [
    [/^day-[a-f0-9]+\.webp$/, 500000],
    [/^day-mobile-/, 250000],
    [/^fonts\/core-/, 220000],
    [/^app\.js$/, 100000],
  ]) {
    const asset = paths.find((p) => pattern.test(p));
    assert(asset && statSync(root + asset).size < budget, String(pattern));
  }
});
