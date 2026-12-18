// З-040: перевірка розбору позначки довантаження на сайті (xlMark — копія xloadMark_ сервера, Xload.gs) і прибирання (xlCut).
// Дані вигадані. Запуск: node harness/xload-re.mjs (входить у npm run check).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const a = src.indexOf('  const XL = {'), c = src.indexOf('  const xlCut = '), b = c < 0 ? -1 : src.indexOf('\n', src.indexOf("replace(/^\\s+/, ''); };", c));
if (a < 0 || b < 0) { console.error('xload-re: не знайшов XL / xlCut в app.js'); process.exit(1); }
const { xlMark, xlCut } = new Function(src.slice(a, b) + '\nreturn { xlMark, xlCut };')();
let bad = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { bad++; console.error('✗ ' + name + ': ' + g + ' ≠ ' + w); } };
const num = t => { const m = xlMark(t); return m ? (m.num || (m.cand ? 'c' + m.cand : '')) : null; };
eq('канонічна', num('Довантаження до № 101. Тент'), '101');
eq('№ 1025 — не 102', xlMark('Довантаження до № 1025.').num, '1025');
eq('№ 1101-103', num('довантаження № 1101-103'), '103');
eq('до 14:00', num('довантаження до 14:00'), '');
eq('до 15.12', num('довантаження до 15.12'), '');
eq('20 палет', num('довантаження № 20 палети'), '');
eq('101 тонни', num('довантаження до № 101 тонни'), '');
eq('5 м3', num('довантаження № 5 м3'), '');
eq('5 т', num('довантаження до № 5 т'), '');
eq('недовантаження', num('недовантаження до № 5'), null);
eq('не довантажили', num('не довантажили № 5'), null);
eq('без довантаження', num('без довантаження'), null);
eq('№ 0', num('довантаження № 0'), '');
eq('коротке до 245', num('довантаж до 245'), 'c245');
eq('слово без номера', num('Тент 22т ДОВАНТАЖЕННЯ'), '');
// прибирання: лише фрагмент, решта тексту людини лишається
const cut = t => { const m = xlMark(t); return m && m.raw ? xlCut(t, m) : t; };
eq('прибрати канонічну', cut('Довантаження до № 101. Тент, 2 палети'), 'Тент, 2 палети');
eq('прибрати в середині', cut('Тент. Довантаження до № 101. Ще'), 'Тент. Ще');
eq('не чіпати 20 палет', cut('довантаження № 20 палети'), 'довантаження № 20 палети');
eq('не чіпати до 14:00', cut('довантаження до 14:00'), 'довантаження до 14:00');
eq('прибрати коротке', cut('довантаж до 245 Київ'), 'Київ');
eq('та сама фраза раніше', cut('Без довантаження до № 7; потім довантаження до № 7. Ще'), 'Без довантаження до № 7; потім Ще');
eq('8 цифр — не номер', num('Довантаження до № 12345678'), '');
eq('№ 1025 цілим', cut('Довантаження до № 1025. А'), 'А');
if (bad) { console.error('xload-re: ' + bad + ' помилок'); process.exit(1); }
console.log('xload-re: усе гаразд');
