// The offline copy (sw.js) must hold every file the page loads, or the installed app breaks offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8');
const shell = JSON.parse(read('sw.js').match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));

test('every script, style and icon the page uses is cached for offline use', () => {
  const html = read('index.html');
  const used = [...html.matchAll(/(?:src|href)="((?:js|css|icons)\/[^"]+|manifest\.webmanifest)"/g)].map(m => m[1]);
  for (const f of used) assert.ok(shell.includes(f), f + ' is missing from SHELL in sw.js');
  for (const f of shell.filter(f => f !== './')) assert.ok(existsSync(new URL(f, root)), f + ' does not exist');
});

test('the manifest points at real icons', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, root)), i.src);
});
