// Runs the released file offline in Edge, desktop and phone. Usage: node test/browser.mjs <folder for pictures>
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const dir = process.argv[2] ?? 'test', url = pathToFileURL(path.resolve('release/FormTreu.html')).href, b = await chromium.launch({ channel: 'msedge' });
let ok = 0, bad = 0; const t = (n, a, e) => { JSON.stringify(a) === JSON.stringify(e) ? ok++ : (bad++, console.log('FAIL', n, JSON.stringify(a), 'expected', JSON.stringify(e))); };
for (const [name, w, h] of [['desk', 1240, 900], ['phone', 390, 844]]) {
  const c = await b.newContext({ offline: true, viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: name === 'phone', colorScheme: name === 'phone' ? 'dark' : 'light' }), p = await c.newPage(), err = [], req = [];
  p.on('pageerror', e => err.push(String(e))); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('request', r => /^(http|ws)/.test(r.url()) && req.push(r.url()));
  const ready = async () => { await p.waitForTimeout(60); await p.waitForFunction(() => document.body.dataset.ready); }, over = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth), at = q => `[data-at="${q}"]`;
  const table = () => p.evaluate(() => [...document.querySelectorAll('#rows tr')].slice(1).map(r => [+r.cells[0].innerText, r.cells[1].innerText, +r.cells[2].innerText]));
  await p.goto(url); await ready();
  t(name + ' start', [await p.getAttribute('html', 'lang'), await p.isVisible('.big'), await p.locator('.bad').count(), await over()], ['de', true, 0, false]);
  await p.screenshot({ path: `${dir}/${name}_sleeve.png`, fullPage: true });
  { const r = await table(); let s = r[0][2] - 2, good = true; for (const x of r) { s += 2; good &&= x[2] === s; } t(name + ' sleeve table adds up', [r.length, good, r.every((x, i) => !i || (x[0] - r[i - 1][0]) % 2 === 0 && x[0] > r[i - 1][0])], [15, true, true]); }
  for (const d of ['front', 'yoke']) { await p.click(`[data-demo=${d}]`); await ready(); t(`${name} ${d}`, [await p.locator('.bad').count(), await over()], [0, false]); await p.screenshot({ path: `${dir}/${name}_${d}.png`, fullPage: true }); }
  { await p.click('[data-demo=yoke]'); await ready(); const s = await p.innerText('#result'); t(name + ' rounds, not rows', [/Reihe/.test(s), /Rundenzähler/.test(s)], [false, true]); await p.click('[data-demo=front]'); await ready(); await p.fill(at('g2.0'), '30'); await p.fill(at('p.mult'), '20'); await ready(); t(name + ' width that does not fit is said', /Breite am Anfang .* (größer|kleiner)/.test(await p.innerText('#result .card >> nth=0')), true); }
  t(name + ' nothing undefined', /undefined|NaN|\{\w\}/.test(await p.innerText('body')), false);
  // same gauge gives the old numbers
  await p.click('[data-demo=yoke]'); await p.fill(at('g2.1'), '28'); await ready(); { const r = await table(); t(name + ' same gauge, same yoke', [r[0][0], r.at(-1)[0], r.at(-1)[2], await p.innerText('.big')], [2, 56, 320, 'Du beginnst mit 96 Maschen und strickst 60 Runden.']); }
  // another version of the same shaping
  await p.fill(at('g2.1'), '32'); await ready(); const many = await p.locator('[data-alt]').count(), first = JSON.stringify(await table()); await p.locator('[data-alt]').last().check(); await ready(); t(name + ' other version', [many > 1, JSON.stringify(await table()) !== first, await p.locator('[data-alt]').last().isChecked()], [true, true, true]);
  // counter, survives a reload, warns when the plan changes
  await p.click('[data-act=plus]'); await p.click('[data-act=plus]'); await p.click('[data-act=plus]'); await p.click('[data-act=minus]'); await p.reload(); await ready(); t(name + ' counter kept', [await p.innerText('.count strong'), await p.locator('tr.past').count() > 0, await p.locator('.bad').count()], ['2', true, 0]);
  await p.fill(at('g2.1'), '30'); await ready(); t(name + ' plan changed', await p.locator('#counter .bad').count(), 1); await p.click('[data-act=zero]'); t(name + ' reset', [await p.innerText('.count strong'), await p.locator('#counter .bad').count()], ['0', 0]);
  // wrong input is named and comes back
  await p.fill(at('g2.0'), ''); await ready(); t(name + ' empty gauge', [await p.innerText('.bad'), await p.getAttribute(at('g2.0'), 'aria-invalid')], ['Bitte alle vier Zahlen der Maschenproben prüfen (4 bis 125).', 'true']); await p.fill(at('g2.0'), '22,5'); await ready(); t(name + ' decimal comma', await p.locator('.bad').count(), 0);
  await p.fill(at('p.rows'), '20'); await ready(); t(name + ' too few rows', await p.innerText('.bad'), 'Formgebung 1 braucht mehr Runden, als das Stück hat.'); await p.fill(at('p.rows'), '60'); await ready();
  await p.fill(at('p.castOn'), '"><img src=x onerror=alert(1)>'); await ready(); await p.click('#lang'); await ready(); t(name + ' text is not run', [await p.locator('#form img').count(), await p.locator('.bad').count()], [0, 1]); await p.fill(at('p.castOn'), '96'); await ready();
  t(name + ' English', [await p.getAttribute('html', 'lang'), /Repeat|every/.test(await p.innerText('.do >> nth=0'))], ['en', true]);
  // add and remove
  await p.click('[data-act=addLine]'); await ready(); t(name + ' two shapings', await p.locator('.shaping').count(), 2); await p.selectOption(at('p.lines.1.kind'), 'neck'); await ready(); t(name + ' edges in rounds', /no edges/.test(await p.innerText('.bad')), true); t(name + ' neck fields', await p.locator(at('p.lines.1.centre')).count(), 1); await p.locator('[data-act=drop]').last().click(); await ready(); t(name + ' removed', [await p.locator('.shaping').count(), await p.locator('.bad').count()], [1, 0]);
  { // review 328: nothing on the needle, but the piece goes on
    const both = (way, start) => ({ kind: 'both', way, start, steps: [[1, 2, 1]] }), load = async (castOn, rows, lines, w) => { await p.evaluate(q => localStorage.setItem('formtreu1', q), JSON.stringify({ lang: 'en', g: [20, 28], g2: [w, 28], p: { flat: true, castOn, mult: 1, plus: 0, rows, lines }, picks: [], done: 0, mark: '' })); await p.reload(); await ready(); };
    await load(4, 50, [both(-1, 1), both(-1, 3), both(1, 5)], 20); t(name + ' used up before an increase', [await p.locator('.big').count(), (await p.innerText('.bad')).startsWith('After row 3 no stitches are left')], [0, true]);
    await load(6, 50, [both(-1, 1), both(-1, 3), both(1, 5)], 10); const left = await p.locator('#rows td.n').allInnerTexts(); t(name + ' converted piece keeps stitches', [await p.locator('.bad, .big').count() > 0, left.includes('0')], [true, false]);
    await load(4, 3, [both(-1, 1), both(-1, 3)], 20); t(name + ' bound off in the last row', [await p.locator('.bad').count(), (await p.locator('#rows td.n').allInnerTexts()).at(-1)], [0, '0']);
  }
  await p.evaluate(() => localStorage.setItem('formtreu1', '{"lang":"xx"}')); await p.reload(); await ready(); t(name + ' broken memory', [await p.locator('.bad').count(), await p.isVisible('.big')], [0, true]);
  if (name === 'desk') { await p.click('[data-demo=front]'); await ready(); await p.emulateMedia({ media: 'print' }); fs.writeFileSync(`${dir}/print.pdf`, await p.pdf({ format: 'A4', margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' } })); await p.emulateMedia({ media: null }); }
  t(name + ' no error, no request', [err, req], [[], []]);
  await c.close();
}
await b.close(); console.log(ok, 'ok', bad, 'failed'); process.exit(bad ? 1 : 0);
