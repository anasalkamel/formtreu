// node test/unit.cjs : engine against slow independent checks, and whole pieces against hand-made cases.
const fs = require("fs"), path = require("path"), M = { exports: {} };
const src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/if \(typeof module[^\n]*\n?/, "");
const X = new Function(src("core.js") + src("piece.js") + "return {usedUp,events,stairs,inTube,distance,fewest,turns,rules,adapt,choose,fold,moved,faults,rowsOf,counts,convert,outline,near2,GOOD};")();
let ok = 0, bad = 0; const t = (n, a, e) => { JSON.stringify(a) === JSON.stringify(e) ? ok++ : (bad++, console.log("FAIL", n, JSON.stringify(a), "expected", JSON.stringify(e))); };
let seed = 5; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648, Math.floor(seed / 65536) % n);
const S = (by, every, times) => ({ by, every, times });

// events by hand
t("events", X.events({ start: 3, steps: [S(1, 2, 2), { unit: [S(1, 2, 1), S(2, 4, 1)], times: 2 }] }), [[3, 1], [5, 2], [7, 3], [11, 5], [13, 6], [17, 8]]);

// distance against a dense sampling written differently
const count = (ev, st, row, y) => ev.reduce((c, e) => e[0] * row <= y + 1e-9 ? e[1] * st : c, 0);
const slow = (a, ga, b, gb) => {
  const top = Math.max(a.at(-1)[0] * ga.row, b.at(-1)[0] * gb.row) + 5;
  for (let e = 0; ; e += 0.1) {
    if (Math.abs(a[0][0] * ga.row - b[0][0] * gb.row) > e || Math.abs(a.at(-1)[0] * ga.row - b.at(-1)[0] * gb.row) > e) continue;
    let fine = true;
    for (let y = 0; y < top + e && fine; y += 0.05) { const v = count(b, gb.st, gb.row, y); fine = v >= count(a, ga.st, ga.row, y - e) - e - 1e-6 && v <= count(a, ga.st, ga.row, y + e) + e + 1e-6; }
    if (fine) return e;
  }
};
let off = 0;
for (let i = 0; i < 60; i++) {
  const line = () => ({ start: 1 + rnd(4), steps: Array.from({ length: 1 + rnd(3) }, () => S(1 + rnd(3), 1 + rnd(5), 1 + rnd(4))) });
  const a = X.events(line()), b = X.events(line()), ga = { st: 3 + rnd(3), row: 2.5 + rnd(3) }, gb = { st: 3.3 + rnd(3), row: 2.7 + rnd(3) };
  const d1 = slow(a, ga, b, gb), d2 = X.distance(X.stairs(a, ga.st, ga.row), X.stairs(b, gb.st, gb.row));
  if (Math.abs(d1 - d2) >= 0.2) console.log("distance", d1, d2, JSON.stringify([a, ga, b, gb]));
  off = Math.max(off, Math.abs(d1 - d2));
}
t("distance as sampled, within 0.2 mm", off < 0.2, true); if (off >= 0.2) console.log(off);

// the search misses nothing: all instructions of cost 1 and 2, measured one by one
let worst = 0, cases = 0;
for (let i = 0; i < 40; i++) {
  const flat = i % 2 === 0, u = flat ? 2 : 1;
  const line = { start: 1 + rnd(3), steps: Array.from({ length: 1 + rnd(2) }, () => S(1 + rnd(2), u * (1 + rnd(3)), 1 + rnd(4))) };
  const g = { st: 4.5, row: 3.5 }, g2 = { st: 3.8 + rnd(12) / 10, row: 2.8 + rnd(14) / 10 }, total = Math.max(1, Math.round(X.moved(line) * g.st / g2.st));
  const rule = X.rules(line, g.st, g.row, g2.st, g2.row, flat, total, false), A = X.stairs(X.events(line), g.st, g.row);
  const best = [0, Infinity, Infinity], see = (cost, l) => { const ev = X.events(l); if (ev.at(-1)[1] !== total) return; const d = X.distance(A, X.stairs(ev, g2.st, g2.row)); for (let k = cost; k <= 2; k++) best[k] = Math.min(best[k], d); };
  const plain = rule.turns.filter(q => q.cost === 1).map(q => q.unit[0]);
  for (const start of rule.starts.filter(s => s < 14)) {
    for (const p of plain) for (let m = 1; m * p.by <= total; m++) {
      const one = { ...p, times: m };
      if (m * p.by === total) see(1, { start, steps: [one] });
      else for (const q of plain) if ((total - m * p.by) % q.by === 0) see(2, { start, steps: [one, { ...q, times: (total - m * p.by) / q.by }] });
    }
    for (const q of rule.turns.filter(q => q.cost === 2)) { const s = q.flat.reduce((a, b) => a + b.by, 0); if (total % s === 0) see(2, { start, steps: [{ unit: q.unit, times: total / s }] }); }
  }
  const T = 60;
  for (const c of [1, 2]) {
    if (best[c] > T) continue;
    cases++;
    let lo = 0, hi = T; while (hi - lo > 0.01) { const m = (lo + hi) / 2; X.fewest(A, m, g2.st, g2.row, total, rule, c) ? hi = m : lo = m; }
    if (Math.abs(hi - best[c]) > 0.03) console.log("search", hi, "one by one", best[c], JSON.stringify(line), g2, c);
    worst = Math.max(worst, Math.abs(hi - best[c]));
  }
}
t("search equals trying everything, " + cases + " cases", worst < 0.03, true);

// same gauge: the pattern stays as it is
const g = { st: 100 / 22, row: 100 / 28 }, L1 = { kind: "both", way: 1, start: 9, steps: [S(1, 8, 6), S(1, 6, 8)] };
const sleeve = { flat: true, castOn: 46, mult: 2, plus: 0, rows: 120, lines: [L1] };
{ const c = X.convert(sleeve, g, g), last = c.all[0].at(-1); t("same gauge changes nothing", [c.piece.castOn, c.piece.rows, last.e < 0.03, last.start, X.events(last)], [46, 120, true, 9, X.events(L1)]); }
t("table of the sleeve", [(({ low, dip, sides, ...r }) => r)(X.rowsOf(sleeve)[0]), X.rowsOf(sleeve).at(-1).left], [{ r: 9, acts: [{ line: 0, by: 1 }], left: 48 }, 74]);

// whole pieces, many gauges: totals, order, widths, sides
const front = { flat: true, castOn: 100, mult: 2, plus: 0, rows: 60, lines: [
  { kind: "both", way: -1, start: 1, steps: [S(4, 2, 1), S(3, 2, 1), S(2, 2, 2), S(1, 2, 4)] },
  { kind: "neck", way: -1, centre: 20, centreRow: 35, start: 37, steps: [S(3, 2, 1), S(2, 2, 2), S(1, 2, 3)] }] };
const yoke = { flat: false, castOn: 96, mult: 8, plus: 0, rows: 60, lines: [{ kind: "round", times: 8, way: 1, start: 2, steps: [S(1, 2, 28)] }] };
const vneck = { flat: true, castOn: 90, mult: 1, plus: 0, rows: 64, lines: [{ kind: "neck", way: -1, centre: 0, centreRow: 1, start: 1, steps: [S(1, 2, 10), S(1, 4, 8)] }] };
t("no faults", [sleeve, front, yoke, vneck].map(p => X.faults(p, g, g)), [[], [], [], []]);
let wrong = [], slowest = 0, big = 0;
for (const [name, p] of Object.entries({ sleeve, front, yoke, vneck })) for (let s = 18; s <= 27; s++) for (let w = 23; w <= 36; w++) {
  const g2 = { st: 100 / s, row: 100 / w }, t0 = Date.now(), c = X.convert(p, g, g2); slowest = Math.max(slowest, Date.now() - t0);
  const say = m => wrong.push(name + " " + s + "/" + w + " " + m);
  if (!c || c.fail !== undefined) { say("nothing"); continue; }
  const q = c.piece, end = c.table.at(-1).left, old = X.rowsOf(p).at(-1).left;
  if (c.table.some(r => r.low < 0) || c.table.at(-1).r > q.rows) say("empty or late");
  if ((q.castOn - q.plus) % q.mult) say("multiple");
  if (Math.abs(q.castOn * g2.st - p.castOn * g.st) > (q.mult / 2 + 1) * g2.st + 1e-6 && name !== "yoke") say("cast-on width");
  if (Math.abs(end * g2.st - old * g.st) > (name === "yoke" ? 8 : 2.01) * g2.st) say("end width " + end * g2.st + " " + old * g.st);
  if (p.flat && (q.rows - p.rows) % 2) say("last side");
  if (p.flat) for (const [i, l] of q.lines.entries()) if (X.events(l).some(e => (e[0] - p.lines[i].start) % 2)) say("wrong side");
  if (name === "front" && (q.castOn - q.lines[1].centre) % 2) say("shoulders uneven");
  if (Math.abs(q.rows * g2.row - p.rows * g.row) > 2 * g2.row) say("height");
  c.used.forEach((u, i) => { big = Math.max(big, c.all[i][u].e); const d = X.distance(X.stairs(X.events(p.lines[i]), g.st, g.row), X.stairs(X.events(q.lines[i]), g2.st, g2.row)); if (Math.abs(d - c.all[i][u].e) > 0.03) say("shown " + c.all[i][u].e + " real " + d); });
}
t("560 conversions", wrong.slice(0, 8), []);
console.log("slowest conversion ms", slowest, "largest shown distance mm", big.toFixed(1));

// broken input is named
const F = (p, a = g, b = g) => X.faults(p, a, b);
t("faults", [F({ ...sleeve, castOn: 45 }), F({ ...sleeve, castOn: 0 }), F(sleeve, { st: NaN, row: 3 }), F({ ...sleeve, lines: [] }), F({ ...sleeve, rows: 50 }), F({ ...front, castOn: 40 }), F({ ...sleeve, lines: [{ ...L1, steps: [S(1, 0, 3)] }] })], [["multOff"], ["castOn"], ["gauge"], ["noLines"], ["late:0"], ["empty"], ["line:0"]]);
// outline: closed, symmetric, right width
{ const o = X.outline(front, g), xs = o.map(q => q[0]); t("outline", [Math.round(Math.max(...xs) + Math.min(...xs)), Math.round(Math.max(...xs) * 2), Math.round(Math.max(...o.map(q => q[1])))], [0, Math.round(100 * g.st), Math.round(60 * g.row)]); }
// review 319: every finding stays a test
const G = (s, w) => ({ st: 100 / s, row: 100 / w }), B = (way, start, ...steps) => ({ kind: "both", way, start, steps }), P = (castOn, rows, lines, o = {}) => ({ flat: true, castOn, mult: 1, plus: 0, rows, lines, ...o });
{ const p = P(8, 12, [B(-1, 1, S(1, 2, 1)), B(-1, 3, S(1, 2, 1)), B(-1, 5, S(1, 2, 1)), B(1, 9, S(3, 2, 1))], { mult: 4 }), c = X.convert(p, G(20, 28), G(10, 28)); t("1 never below zero", c.fail === "empty" || c.table.every(r => r.low >= 0), true); }
t("2 bind-offs one side per row", X.rowsOf(front).slice(0, 4).map(r => [r.r, r.left]), [[1, 96], [2, 92], [3, 89], [4, 86]]);
t("4 gauges too far apart", F(P(96, 101, [{ kind: "round", times: 8, way: 1, start: 1, steps: [S(1, 60, 2)] }], { flat: false }), G(4, 4), G(125, 125)), ["far"]);
{ let top = 0; for (const [a, b] of [[G(20, 20), G(40, 40)], [G(20, 40), G(40, 20)], [G(20, 20), G(10, 40)]]) for (const l of [B(1, 1, S(1, 60, 5)), B(1, 1, S(2, 2, 100)), B(1, 1, S(1, 30, 5), S(2, 1, 60), S(5, 7, 20)), B(1, 40, S(3, 20, 20), S(1, 1, 100))]) for (const flat of [true, false]) { const t0 = Date.now(); X.convert(P(400, 1000, [flat ? l : { ...l, kind: "round", times: 8 }], { flat }), a, b); top = Math.max(top, Date.now() - t0); } console.log("slowest extreme input ms", top); t("4 extreme input ends", top < 8000, true); }
{ const l = B(1, 1, S(1, 2, 4)), c = X.convert(P(40, 10, [l]), G(20, 100), G(20, 60)); t("6 sizes that were tried are named", Array.isArray(c.all[0][0].sizes), true); }
{ const v = { kind: "neck", way: -1, centre: 0, centreRow: 15, start: 21, steps: [S(1, 2, 8)] }, c = X.convert(P(80, 40, [v]), G(20, 28), G(20, 32)); t("7 split of a V neck", [(({ dip, sides, ...r }) => r)(X.rowsOf(P(80, 40, [v]))[0]), c.table[0].acts[0].split, c.table[0].r], [{ r: 15, acts: [{ line: 0, split: true, centre: 0 }], left: 80, low: 40 }, true, 17]); }
t("8 one shoulder used up", F(P(40, 30, [{ kind: "neck", way: -1, centre: 20, centreRow: 5, start: 7, steps: [S(1, 2, 4)] }, { kind: "left", way: -1, start: 7, steps: [S(2, 2, 4)] }])), ["empty"]);
{ const c = X.convert(P(60, 12, [B(-1, 1, S(1, 1, 1), S(1, 2, 2))]), G(20, 20), G(20, 40)); t("9 side kept", X.events(c.piece.lines[0]).every(e => e[0] % 2 === 1), true); }
t("10 no edges in rounds", F({ ...sleeve, flat: false }), ["edges"]);
// review 328: nothing on the needle, but the piece goes on
{
  const three = [B(-1, 1, S(1, 2, 1)), B(-1, 3, S(1, 2, 1)), B(1, 5, S(1, 2, 1))], a = G(20, 28), b = G(10, 28), c = X.convert(P(6, 50, three), a, b);
  t("328 pattern is fine, converted never empty in between", [F(P(6, 50, three), a, b), c.fail === "empty" || X.usedUp(c.piece, c.table) === 0], [[], true]);
  t("328 pattern itself empty before an increase", F(P(4, 50, three)), ["spent:3"]);
  t("328 plain rows after the last stitch", [F(P(4, 50, [B(-1, 1, S(1, 2, 2))])), F(P(4, 3, [B(-1, 1, S(1, 2, 2))]))], [["spent:3"], []]);
  t("328 more taken than there is, given back in the same row", F(P(1, 9, [{ ...B(-1, 1, S(2, 2, 1)), kind: "left" }, { ...B(1, 1, S(2, 2, 1)), kind: "left" }])), ["empty"]);
  const shoulders = P(40, 21, [{ kind: "neck", way: -1, centre: 20, centreRow: 5, start: 7, steps: [S(1, 2, 4)] }, B(-1, 18, S(3, 2, 2))]);
  t("328 shoulders bound off one after the other", [F(shoulders), F({ ...shoulders, rows: 23 })], [[], ["spent:21"]]);
  // random small pieces, followed row by row with a separate count
  const walk = p => { // true: every row starts with stitches, and none is taken that is not there
    const acts = {}, add = (r, k, n) => { (acts[r] ??= []).push([k, n]); };
    for (const l of p.lines) { let r = l.start, first = true; const flat1 = l.steps.flatMap(s => s.unit ? Array(s.times).fill(s.unit).flat() : [s]); for (const s of flat1) for (let i = 0; i < s.times; i++) { if (!first) r += s.every; first = false; const n = s.by * l.way; if (l.kind === "round") add(r, 0, n * l.times); else if (l.kind === "left" || l.kind === "right") add(r, 0, n); else if (p.flat && s.by > 1) { add(r, 0, n); add(r + 1, 0, n); } else add(r, 0, 2 * n); } }
    let n = p.castOn; for (let r = 1; r <= p.rows; r++) { if (n <= 0) return false; const l = acts[r] ?? [], minus = l.filter(q => q[1] < 0).reduce((s, q) => s + q[1], 0), plus = l.filter(q => q[1] > 0).reduce((s, q) => s + q[1], 0); if (n + minus < 0 || (n + minus === 0 && plus)) return false; n += minus + plus; }
    return true;
  };
  let z = 328; const rnd = n => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; };
  let differ = 0, broken = 0, made = 0, refused = 0, ended = 0;
  for (let i = 0; i < 4000; i++) {
    const flat = rnd(3) > 0, lines = Array.from({ length: 1 + rnd(3) }, () => ({ kind: flat ? ["both", "left", "right"][rnd(3)] : "round", times: 1 + rnd(3), way: rnd(3) ? -1 : 1, start: 1 + rnd(6), steps: Array.from({ length: 1 + rnd(2) }, () => S(1 + rnd(2), 1 + rnd(3), 1 + rnd(2))) }));
    const p = P(1 + rnd(14), 1, lines, { flat }); p.rows = X.rowsOf(p).at(-1).r + (rnd(2) ? rnd(4) : 0);
    const g2 = G(10 + rnd(30), 14 + rnd(40)), bad = X.faults(p, G(20, 28), g2); if (!bad.every(q => /^(empty|spent)/.test(q))) throw Error(bad);
    if (walk(p) !== !bad.length) { differ++; console.log("walk", JSON.stringify(p), bad); }
    if (bad.length) { refused++; continue; }
    const c = X.convert(p, G(20, 28), g2); if (c.fail !== undefined) continue;
    made++; const end = X.rowsOf(p).at(-1).left; if (!end) ended++; if (!walk(c.piece) || (end === 0) !== (c.table.at(-1).left === 0)) { broken++; console.log("converted", JSON.stringify([p, g2, c.piece])); }
  }
  console.log("random pieces: converted", made, "of these bound off completely", ended, "refused", refused); t("328 random pieces against a separate count", [differ, broken, made > 300, ended > 10], [0, 0, true, true]);
}
console.log(ok, "ok", bad, "failed"); process.exit(bad ? 1 : 0);
