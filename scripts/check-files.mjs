#!/usr/bin/env node
// 15.12: перевірка цілісності файлів репозиторію перед злиттям.
// Падає (код 1), якщо:
//   - у будь-якому текстовому файлі лишилися позначки конфлікту злиття (<<<<<<< / ======= / >>>>>>>);
//   - будь-який *.json або *.webmanifest не розбирається як JSON.
// Привід: 15.12 коміт із позначками конфлікту в harness/fixtures.json пройшов «Перевірку сайту» зеленим —
// перевірка екранів тихо перейшла на «лише екран входу».
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.pdf', '.zip']);
let files;
try { files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean); }
catch (e) { console.error('❌ Не вдалося отримати список файлів (git ls-files): ' + e.message); process.exit(1); }

const bad = [];
for (const f of files) {
  if (BIN.has(extname(f).toLowerCase())) continue;
  let txt;
  try { txt = readFileSync(join(root, f), 'utf8'); } catch (e) { continue; }   // файл видалено в робочій копії
  const lines = txt.split('\n');
  const open = lines.findIndex(l => /^<{7}( |$)/.test(l)), close = lines.findIndex(l => /^>{7}( |$)/.test(l));
  if (open >= 0 || close >= 0) bad.push(f + ': позначки конфлікту злиття (рядок ' + ((open >= 0 ? open : close) + 1) + ')');
  if (/\.(json|webmanifest)$/i.test(f)) {
    try { JSON.parse(txt); } catch (e) { bad.push(f + ': не розбирається як JSON — ' + e.message); }
  }
}
if (bad.length) {
  console.error('❌ Зіпсовані файли:\n  ' + bad.join('\n  '));
  if (process.env.GITHUB_ACTIONS) for (const b of bad) console.log('::error title=Зіпсований файл::' + b.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
  process.exit(1);
}
console.log('Файли цілі: ' + files.length + ' (без позначок конфлікту, JSON розбирається).');
