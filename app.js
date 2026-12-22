// Page. build_single.mjs joins core.js, piece.js, text.js and this file into one script.
const DEMO = {
  sleeve: { g: [22, 28], g2: [23, 32], p: { flat: true, castOn: 46, mult: 2, plus: 0, rows: 120, lines: [{ kind: 'both', way: 1, start: 9, steps: [[1, 8, 6], [1, 6, 8]] }] } },
  front: { g: [22, 28], g2: [20, 32], p: { flat: true, castOn: 100, mult: 2, plus: 0, rows: 60, lines: [{ kind: 'both', way: -1, start: 1, steps: [[4, 2, 1], [3, 2, 1], [2, 2, 2], [1, 2, 4]] }, { kind: 'neck', way: -1, centre: 20, centreRow: 35, start: 37, steps: [[3, 2, 1], [2, 2, 2], [1, 2, 3]] }] } },
  yoke: { g: [22, 28], g2: [22, 32], p: { flat: false, castOn: 96, mult: 8, plus: 0, rows: 60, lines: [{ kind: 'round', times: 8, way: 1, start: 2, steps: [[1, 2, 28]] }] } },
};
const $ = q => document.querySelector(q), esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt() + ';'), say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const KEY = 'formtreu1', copy = o => JSON.parse(JSON.stringify(o));
const fresh = (lang, demo) => ({ lang, ...copy(DEMO[demo]), picks: [], done: 0, mark: '' });
let V = TEXT.de, S = fresh((navigator.language || 'de').startsWith('de') ? 'de' : 'en', 'sleeve'), W = TEXT[S.lang], now = null, timer = 0;
const sane = q => q && Object.hasOwn(TEXT, q.lang) && Array.isArray(q.g) && Array.isArray(q.g2) && q.p && Array.isArray(q.p.lines) && q.p.lines.every(l => l && Array.isArray(l.steps) && l.steps.length && l.steps.every(Array.isArray) && Object.hasOwn(TEXT.de.where, l.kind)) && Array.isArray(q.picks) && Number.isInteger(q.done) && q.done >= 0;
try { const q = JSON.parse(localStorage.getItem(KEY)); if (sane(q)) S = q; } catch { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* the page works without it */ } };
const cm = mm => (mm / 10).toLocaleString(S.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' cm';
const away = v => v >= 10 ? cm(v) : (Math.ceil(v * 10 - .01) / 10).toLocaleString(S.lang, { maximumFractionDigits: 1 }) + ' mm';

// ---------- form ----------
const field = (label, at, value) => `<label>${label}<input inputmode="decimal" data-at="${at}" value="${esc(value ?? '')}"></label>`;
const pick = (label, at, value, list) => `<label>${label}<select data-at="${at}">${list.map(([v, n]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
function shapingForm(l, i, many) {
  const at = 'p.lines.' + i, neck = l.kind === 'neck', ring = l.kind === 'round';
  return `<fieldset class="shaping"><legend>${W.line} ${i + 1}</legend><div class="pair">
    <div class="all">${pick(W.kind, at + '.kind', l.kind, ['both', 'neck', 'round', 'left', 'right'].map(k => [k, W[k]]))}</div>
    ${neck ? '' : pick(W.way, at + '.way', l.way, [[-1, W.dec], [1, W.inc]])}${ring ? field(W.places, at + '.times', l.times) : ''}
    ${neck ? field(W.centre, at + '.centre', l.centre) + field(W.centreRow, at + '.centreRow', l.centreRow) : ''}${field(W.start, at + '.start', l.start)}</div>
    ${l.steps.map((s, j) => `<div class="step">${field(W.times, `${at}.steps.${j}.2`, s[2])}${field(ring ? W.byR : W.by, `${at}.steps.${j}.0`, s[0])}${field(W.every, `${at}.steps.${j}.1`, s[1])}<button type="button" class="x" data-act="dropStep" data-i="${i}" data-j="${j}" aria-label="${W.dropStep}"${l.steps.length < 2 ? ' disabled' : ''}>×</button></div>`).join('')}
    <div class="row"><button type="button" class="link" data-act="addStep" data-i="${i}">${W.addStep}</button>${many ? `<button type="button" class="link" data-act="drop" data-i="${i}">${W.drop}</button>` : ''}</div></fieldset>`;
}
function drawForm() {
  const p = S.p, own = (key, title) => `<fieldset><legend>${title}</legend><div class="pair">${field(W.st10, key + '.0', S[key][0])}${field(W.row10, key + '.1', S[key][1])}</div></fieldset>`;
  $('#form').innerHTML = own('g', W.gOld) + own('g2', W.gNew) + `<fieldset><legend>${W.piece}</legend>
    <label class="one"><input type="checkbox" data-at="p.flat"${p.flat ? ' checked' : ''}>${W.flat}</label>
    <div class="pair">${field(W.cast, 'p.castOn', p.castOn)}${field(W.rows, 'p.rows', p.rows)}${field(W.mult, 'p.mult', p.mult)}${field(W.plus, 'p.plus', p.plus)}</div><p class="hint">${W.multHint}</p></fieldset>`
    + p.lines.map((l, i) => shapingForm(l, i, p.lines.length > 1)).join('')
    + (p.lines.length < 4 ? `<button type="button" class="link" data-act="addLine">${W.addLine}</button>` : '') + `<p class="hint">${W.startHint}</p>`;
}
const number = s => { const v = String(s ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(v) ? +v : NaN; };
function model() {
  const n = number, ga = a => ({ st: 100 / n(a[0]), row: 100 / n(a[1]) }), p = S.p;
  return { g: ga(S.g), g2: ga(S.g2), p: { flat: !!p.flat, castOn: n(p.castOn), mult: n(p.mult), plus: n(p.plus), rows: n(p.rows), lines: p.lines.map(l => ({
    kind: l.kind, way: l.kind === 'neck' || +l.way < 0 ? -1 : 1, start: n(l.start), times: l.kind === 'round' ? n(l.times) : 0, centre: l.kind === 'neck' ? n(l.centre) : 0, centreRow: l.kind === 'neck' ? n(l.centreRow) : 0,
    steps: l.steps.map(s => ({ by: n(s[0]), every: n(s[1]), times: n(s[2]) })) })) } };
}

// ---------- words of the instruction ----------
const actText = (a, lines) => { const l = lines[a.line]; if (a.split) return a.centre ? say(V.aMid, { n: a.centre }) : V.aSplit; const many = a.by > 1 && l.kind !== 'round'; return say(l.way < 0 ? (many ? V.aOff : V.aDec) : (many ? V.aOn : V.aInc), { n: a.by, w: say(V.where[l.kind + (a.side ?? '')], { p: l.times }) }); };
const rowText = (r, lines) => { const s = r.acts.map(a => actText(a, lines)).join(V.and); return s[0].toUpperCase() + s.slice(1); };
const stepText = (s, first) => {
  if (s.unit) return `${say(V.unit, { t: s.times })}<ul class="do">${s.unit.map(u => `<li>${stepText(u)}</li>`).join('')}</ul>`;
  if (s.times === 1) return say(first ? V.only : s.every === 1 ? V.once1 : V.once, { b: s.by, e: s.every });
  return say(s.every === 1 ? V.step1 : V.step, { t: s.times, b: s.by, e: s.every });
};
const faultText = f => { const [k, i] = f.split(':'); return say(V.err[k], { i: +i + 1, r: i }); };

// ---------- result ----------
function picture(a, b, c) {
  const all = [...a, ...b, ...c], xs = all.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...all.map(q => q[1])), size = Math.max(x1 - x0, y1), pad = size * .03, u = size / 100;
  const d = o => 'M' + o.map(([x, y]) => x.toFixed(1) + ' ' + (y1 - y).toFixed(1)).join('L') + 'Z';
  return `<svg viewBox="${x0 - pad} ${-pad} ${x1 - x0 + 2 * pad} ${y1 + 2 * pad}" role="img" aria-label="${V.target}, ${V.plain}, ${V.ours}"><path d="${d(a)}" fill="var(--shape)"/><path d="${d(b)}" fill="none" stroke="var(--off)" stroke-width="${u * .6}" stroke-dasharray="${u * 2} ${u * 1.4}"/><path d="${d(c)}" fill="none" stroke="var(--edge)" stroke-width="${u * .6}"/></svg>
  <ul class="legend"><li><i style="background:var(--shape)"></i>${V.target}</li><li><i class="dash"></i>${V.plain}</li><li><i class="full"></i>${V.ours}</li></ul>`;
}
function solveAll() {
  V = S.p.flat ? W : inRounds(W);
  const m = model(), bad = faults(m.p, m.g, m.g2), stop = list => { now = null; store(); $('#result').innerHTML = `<div class="card" role="alert">${list.map(f => `<p class="bad">${f}</p>`).join('')}</div>`; };
  if (bad.length) return stop([...new Set(bad)].map(faultText));
  const c = convert(m.p, m.g, m.g2, S.picks);
  if (!c || c.fail !== undefined) return stop([c?.fail === 'empty' ? V.tooSmall : V.none]);
  const mark = JSON.stringify([c.piece.castOn, c.piece.rows, c.piece.lines.map(l => [l.kind, l.way, l.times, l.centre, l.centreRow, events(l)])]);
  if (!S.done) S.mark = mark;
  S.done = Math.min(S.done, c.piece.rows);
  now = { m, c, mark };
  store(); drawResult();
}
function lineCard(l, i, c) {
  const all = c.all[i], ev = events(l), name = V[l.kind];
  return `<div class="line"><h3>${name[0].toUpperCase() + name.slice(1)}</h3>${l.kind === 'neck' ? `<p>${say(l.centre ? V.mid : V.part, { r: l.centreRow, n: l.centre })}</p>` : ''}
    <p>${say(l.way < 0 ? V.firstDec : V.firstInc, { r: ev[0][0], n: ev.length })}</p><ul class="do">${l.steps.map((s, k) => `<li>${stepText(s, !k)}</li>`).join('')}</ul>${ev.length > 1 ? `<p class="hint">${V.countFirst}${now.m.p.flat && ['both', 'neck'].includes(l.kind) && ev.some((v, k) => v[1] - (ev[k - 1]?.[1] ?? 0) > 1) ? ' ' + V.twice : ''}</p>` : ''}
    ${all.length > 1 ? `<div class="alt" role="radiogroup" aria-label="${V.simpler}"><b>${V.simpler}</b>${all.map((a, k) => `<label><input type="radio" name="alt${i}" data-alt="${i}" value="${k}"${k === c.used[i] ? ' checked' : ''}>${say(V.altText, { s: a.cost === 1 ? V.s1 : say(V.sn, { n: a.cost }), e: away(a.e) })}</label>`).join('')}</div>` : ''}</div>`;
}
// What the shaping distance does not contain: widths and height of the whole piece, if more than 5 mm off.
function gapText(m, c) {
  const q = c.piece, neck = m.p.lines.findIndex(l => l.kind === 'neck'), ring = m.p.lines.every(l => l.kind === 'round');
  const list = [[ring ? V.round0 : V.gStart, q.castOn * m.g2.st - m.p.castOn * m.g.st], [ring ? V.roundTop : V.gEnd, c.table.at(-1).left * m.g2.st - rowsOf(m.p).at(-1).left * m.g.st], [V.gHigh, q.rows * m.g2.row - m.p.rows * m.g.row]];
  if (neck >= 0) list.push([V.gMid, q.lines[neck].centre * m.g2.st - m.p.lines[neck].centre * m.g.st]);
  const big = list.filter(x => Math.abs(x[1]) > GOOD).map(([n, d]) => say(d > 0 ? V.more : V.less, { n, d: away(Math.abs(d)) }));
  return big.length ? ' ' + say(V.gaps, { l: big.join(', ') }) : '';
}
function drawResult() {
  const { m, c } = now, q = c.piece, edge = (l, g) => stairs(events(l), g.st, g.row), ring = m.p.lines.every(l => l.kind === 'round');
  const plain = Math.max(...m.p.lines.map(l => distance(edge(l, m.g), edge(l, m.g2)))), ours = Math.max(...c.all.map((a, i) => a[c.used[i]].e));
  const oldEnd = rowsOf(m.p).at(-1).left, newEnd = c.table.at(-1).left, tr = (n, a) => `<tr><th scope="row">${n}</th>${a.map(v => `<td class="n">${v}</td>`).join('')}</tr>`, w = (n, g) => `${n} ${V.st}<br>${cm(n * g.st)}`;
  $('#result').innerHTML = `<div class="card"><p class="big">${say(ring ? V.begin : V.result, { n: q.castOn, r: q.rows })}</p>
    <p>${plain <= GOOD ? say(V.missSame, { a: away(plain) }) : say(V.miss, { a: away(plain), b: away(ours) })}${gapText(m, c)}</p>${picture(outline(m.p, m.g), outline(m.p, m.g2), outline(q, m.g2))}</div>
  <div class="card"><h2>${V.new}</h2>${q.lines.map((l, i) => lineCard(l, i, c)).join('')}<p class="hint noprint">${c.all.some((a, i) => a[c.used[i]].cut) ? V.cut : say(V.proof, { k: [...new Set(c.all.flatMap((a, i) => a[c.used[i]].sizes))].sort((a, b) => a - b).join(V.or) })}</p></div>
  <div class="card noprint" id="counter"></div>
  <div class="card"><h2>${V.m}</h2><div class="sizes"><table><tr><td></td><th class="n">${V.mA}</th><th class="n">${V.mB}</th><th class="n">${V.mC}</th></tr>${tr(ring ? V.round0 : V.wBottom, [w(m.p.castOn, m.g), w(m.p.castOn, m.g2), w(q.castOn, m.g2)])}${tr(ring ? V.roundTop : V.wTop, [w(oldEnd, m.g), w(oldEnd, m.g2), w(newEnd, m.g2)])}${tr(V.high, [cm(m.p.rows * m.g.row), cm(m.p.rows * m.g2.row), cm(q.rows * m.g2.row)])}</table></div></div>
  <div class="card long"><div class="row wide"><h2>${V.table}</h2><button type="button" class="btn ghost noprint" data-act="print">${V.print}</button></div><div class="scroll" id="rows" tabindex="0" role="region" aria-label="${V.table}"></div>${q.lines.some(l => l.kind === 'neck') ? `<p class="hint">${V.leftBoth}</p>` : ''}</div>`;
  drawCount();
}
function drawCount() {
  const { c } = now, q = c.piece, next = c.table.find(r => r.r > S.done);
  const text = S.done >= q.rows ? V.finished : next ? say(next.r === S.done + 1 ? V.now : V.nextAct, { r: next.r, a: rowText(next, q.lines) }) : say(V.noMore, { n: q.rows - S.done });
  $('#counter').innerHTML = `<h2>${V.count}</h2>${S.done && S.mark !== now.mark ? `<p class="bad">${V.changed}</p>` : ''}<div class="count"><div><strong>${S.done}</strong> / ${q.rows} ${V.atRow}</div><p>${text}</p><button type="button" class="btn" data-act="plus"${S.done >= q.rows ? ' disabled' : ''}>${V.done}</button><button type="button" class="link" data-act="minus"${S.done ? '' : ' disabled'}>${V.back}</button><button type="button" class="link" data-act="zero"${S.done ? '' : ' disabled'}>${V.reset}</button></div>`;
  $('#rows').innerHTML = `<table><tr><th>${V.tR}</th><th>${V.tA}</th><th class="n">${V.tL}</th></tr>${c.table.map(r => `<tr class="${r.r <= S.done ? 'past' : r === next ? 'next' : ''}"><td>${r.r}</td><td>${rowText(r, q.lines)}</td><td class="n">${r.left}</td></tr>`).join('')}</table>`;
}

// ---------- actions ----------
const later = () => { clearTimeout(timer); delete document.body.dataset.ready; timer = setTimeout(() => { solveAll(); document.body.dataset.ready = '1'; }, 250); };
const put = (at, v) => { const k = at.split('.'), last = k.pop(); k.reduce((o, x) => o[x], S)[last] = v; };
function words() {
  W = TEXT[S.lang]; document.documentElement.lang = S.lang; $('#lang').textContent = W.other;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = W[e.dataset.t];
  for (const e of document.querySelectorAll('[data-demo]')) e.textContent = W[e.dataset.demo];
  $('#facts').innerHTML = W.facts.map(f => `<li>${f}</li>`).join('');
  drawForm();
}
const flush = () => { clearTimeout(timer); solveAll(); document.body.dataset.ready = '1'; };
$('#lang').onclick = () => { S.lang = S.lang === 'de' ? 'en' : 'de'; words(); flush(); };
document.addEventListener('click', e => {
  const demo = e.target.closest('[data-demo]'), b = e.target.closest('[data-act]');
  if (demo) { S = fresh(S.lang, demo.dataset.demo); drawForm(); flush(); return; }
  if (!b) return;
  const i = +b.dataset.i, L = S.p.lines, act = b.dataset.act;
  if (act === 'print') return print();
  if (['plus', 'minus', 'zero'].includes(act)) {
    if (!now) return;
    if (!S.done) S.mark = now.mark;
    S.done = act === 'plus' ? Math.min(S.done + 1, now.c.piece.rows) : act === 'minus' ? Math.max(0, S.done - 1) : 0;
    drawCount(); store(); ($(`[data-act=${act}]:not(:disabled)`) ?? $('[data-act=plus]:not(:disabled)'))?.focus(); return;
  }
  if (act === 'addStep') L[i].steps.push([1, 2, 1]);
  if (act === 'dropStep') L[i].steps.splice(+b.dataset.j, 1);
  if (act === 'drop') L.splice(i, 1);
  if (act === 'addLine') L.push({ kind: 'both', way: -1, start: 1, steps: [[1, 2, 1]] });
  S.picks = []; drawForm(); later();
  if (act === 'addStep') $(`[data-at="p.lines.${i}.steps.${L[i].steps.length - 1}.2"]`).focus();
  if (act === 'addLine') $(`[data-at="p.lines.${L.length - 1}.kind"]`).focus();
});
$('#form').addEventListener('submit', e => e.preventDefault());
$('#form').addEventListener('input', e => {
  const at = e.target.dataset.at; if (!at) return;
  put(at, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') e.target.setAttribute('aria-invalid', Number.isNaN(number(e.target.value)));
  if (at.endsWith('.kind')) { const l = S.p.lines[+at.split('.')[2]]; l.times ??= 8; l.centre ??= 10; l.centreRow ??= 1; drawForm(); $(`[data-at="${at}"]`).focus(); }
  S.picks = []; later();
});
$('#result').addEventListener('change', e => { const i = e.target.dataset.alt; if (i === undefined) return; S.picks[i] = +e.target.value; solveAll(); $(`[data-alt="${i}"]:checked`)?.focus(); });
words(); solveAll(); document.body.dataset.ready = '1';
