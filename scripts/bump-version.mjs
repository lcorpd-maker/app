#!/usr/bin/env node
// Міняє версію сайту в усіх місцях разом: VERSION і ?v= у sw.js, ?v= в index.html.
// Запуск: node scripts/bump-version.mjs 58.19   (без числа — показує поточну версію і чи всі місця збігаються)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['sw.js', 'index.html'];
const read = f => readFileSync(join(root, f), 'utf8');

function found() {
  const out = new Set();
  const sw = read('sw.js');
  const m = sw.match(/const VERSION = 'v([\d.]+)'/);
  if (m) out.add(m[1]);
  for (const f of files) for (const x of read(f).matchAll(/\?v=([\d.]+)/g)) out.add(x[1]);
  return [...out];
}

const next = process.argv[2];
if (!next) {
  const v = found();
  console.log(v.length === 1 ? 'Версія ' + v[0] + ' — усі місця збігаються.' : 'УВАГА: різні версії в файлах: ' + v.join(', '));
  process.exit(v.length === 1 ? 0 : 1);
}
if (!/^\d+\.\d+$/.test(next)) { console.error('Версія має бути у вигляді 58.19'); process.exit(1); }

let changed = 0;
for (const f of files) {
  const before = read(f);
  const after = before
    .replace(/const VERSION = 'v[\d.]+'/, "const VERSION = 'v" + next + "'")
    .replace(/\?v=[\d.]+/g, '?v=' + next);
  if (after !== before) { writeFileSync(join(root, f), after); changed++; }
}
const v = found();
if (v.length !== 1 || v[0] !== next) { console.error('Не вдалося: у файлах ' + v.join(', ')); process.exit(1); }
console.log('Версія ' + next + ' (змінено файлів: ' + changed + '). Не забудьте коротко описати зміну в коміті.');
