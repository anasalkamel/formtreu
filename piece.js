// A whole knitted piece: stitches on the needle, all shaping lines together, drawing data.
// piece: {flat, castOn, mult, plus, rows, lines:[{kind, way, start, steps, centre, times}]}
// kind: both | left | right | neck (both sides of a centre bind-off) | round (times = stitches changed per round)
// For a neck the line's start is the row of the first action beside the centre; centreRow is the bind-off row.

const LINES = { both: 2, left: 1, right: 1, neck: 2 };
const fold = l => l.kind === "round" ? l.times : LINES[l.kind];
const moved = l => events(l).reduce((m, e) => e[1], 0);
const near2 = (want, start) => { const a = Math.max(1, Math.round(want)); if ((a - start) % 2 === 0) return a; return want >= a || a === 1 ? a + 1 : a - 1; };

function faults(p, g, g2) {
  const bad = [], whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  for (const q of [g, g2]) if (!(q.st >= 0.8 && q.st <= 25 && q.row >= 0.8 && q.row <= 25)) bad.push("gauge");
  if (!bad.length && [g.st / g2.st, g.row / g2.row].some(q => q > 2 || q < 0.5)) bad.push("far");
  if (bad.length) return bad;
  if (!whole(p.castOn, 1, 1500)) bad.push("castOn");
  if (!whole(p.rows, 1, 1000)) bad.push("rows");
  if (!whole(p.mult, 1, 60) || !whole(p.plus, 0, p.mult - 1)) bad.push("mult");
  else if ((p.castOn - p.plus) % p.mult) bad.push("multOff");
  if (!p.lines.length) bad.push("noLines");
  if (p.lines.filter(l => l.kind === "neck").length > 1) bad.push("necks");
  if (!p.flat && p.lines.some(l => l.kind !== "round")) bad.push("edges");
  p.lines.forEach((l, i) => {
    if (!whole(l.start, 1, 1000) || !l.steps.length || l.steps.some(s => !whole(s.by, 1, 60) || !whole(s.every, 1, 60) || !whole(s.times, 1, 200))) return bad.push("line:" + i);
    if (l.kind === "round" && !whole(l.times, 1, 40)) return bad.push("line:" + i);
    if (l.kind === "neck" && (!whole(l.centre, 0, p.castOn) || !whole(l.centreRow, 1, l.start))) return bad.push("line:" + i);
    if (moved(l) > 300) return bad.push("line:" + i);
  });
  if (bad.length) return bad;
  const table = rowsOf(p), last = table.at(-1);
  if (last.r > p.rows) bad.push("late:" + last.acts[0].line);
  const gone = usedUp(p, table);
  if (gone < 0) bad.push("empty"); else if (gone) bad.push("spent:" + gone);
  return bad;
}

// 0 if there is always something on the needle until the end. -1: fewer than zero stitches.
// Otherwise the row after which nothing is left although more shaping or plain rows follow.
// After the split each half is knitted alone: one may be finished while the other goes on.
function usedUp(p, table) {
  if (table.some(r => r.low < 0)) return -1;
  for (const [i, r] of table.entries()) {
    const later = table.slice(i + 1);
    if (r.dip.length === 1 ? r.dip[0] === 0 && (later.length || r.left) : r.dip.some((v, j) => v < 1 && [r, ...later].some(q => q.sides[j] !== v))) return r.r;
  }
  const last = table.at(-1);
  return last && last.left === 0 && last.r < p.rows ? last.r : 0;
}

// Every row in which something happens, and the stitches left after it.
// Worked flat, two or more stitches at once go at the beginning of a row: the second side follows one row later.
const paired = (p, l, by) => p.flat && by > 1 && (l.kind === "both" || l.kind === "neck");
function rowsOf(p) {
  const map = new Map(), put = (r, a) => { if (!map.has(r)) map.set(r, []); map.get(r).push(a); };
  p.lines.forEach((l, i) => {
    if (l.kind === "neck") put(l.centreRow, { line: i, split: true, centre: l.centre });
    let was = 0;
    for (const [r, c] of events(l)) {
      const by = c - was; was = c;
      if (paired(p, l, by)) { put(r, { line: i, by, side: 0 }); put(r + 1, { line: i, by, side: 1 }); } else put(r, { line: i, by });
    }
  });
  let a = p.castOn / 2, b = a, open = false; // the two halves
  return [...map.keys()].sort((x, y) => x - y).map(r => {
    // what a row takes away must be there before it adds anything: dip = stitches in between
    const takes = act => act.split || p.lines[act.line].way < 0, sides = () => open ? [a, b] : [a + b];
    let dip = null;
    for (const act of [...map.get(r).filter(takes), null, ...map.get(r).filter(q => !takes(q))]) {
      if (!act) { dip = sides(); continue; }
      const l = p.lines[act.line];
      if (act.split) { open = true; a -= act.centre / 2; b -= act.centre / 2; continue; }
      const d = l.way * act.by;
      if (l.kind === "round") { a += d * l.times / 2; b += d * l.times / 2; }
      else { if (l.kind !== "right" && act.side !== 1) a += d; if (l.kind !== "left" && act.side !== 0) b += d; }
    }
    return { r, acts: map.get(r), left: a + b, low: Math.min(...dip), dip, sides: sides() };
  });
}

// New counts that keep every width: each line may round down or up. All mixes, the best first.
function counts(p, g, g2) {
  const q = g.st / g2.st, n = p.lines.length, want = p.lines.map(l => moved(l) * q);
  const neck = p.lines.find(l => l.kind === "neck"), pairs = p.lines.every(l => fold(l) % 2 === 0);
  const end = q * (rowsOf(p).at(-1)?.left ?? p.castOn);
  const casts = [], c0 = Math.round((p.castOn * q - p.plus) / p.mult);
  for (const k of [c0 - 1, c0, c0 + 1]) if (k * p.mult + p.plus > 0) casts.push(k * p.mult + p.plus);
  const mids = neck?.centre ? [-1, 0, 1].map(d => Math.max(1, Math.round(neck.centre * q) + d)) : [0];
  // two shoulders need an even rest; only asked for if the old pattern has it
  const even = neck && pairs && (p.castOn - (neck.centre || 0)) % 2 === 0;
  const out = [];
  for (const cast of casts) for (const mid of mids) {
    if (even && (cast - mid) % 2) continue;
    for (let bits = 0; bits < 1 << n; bits++) {
      const ks = want.map((w, i) => Math.max(1, bits >> i & 1 ? Math.ceil(w - TINY) : Math.floor(w + TINY)));
      const left = cast - mid + p.lines.reduce((s, l, i) => s + l.way * ks[i] * fold(l), 0);
      if (left < 0 || (end === 0) !== (left === 0)) continue;
      const off = [cast - p.castOn * q, left - end, mid - (neck?.centre || 0) * q, ...ks.map((k, i) => (k - want[i]) * fold(p.lines[i]))].map(Math.abs);
      const score = Math.max(...off) * 1000 + off.reduce((a, b) => a + b, 0);
      out.push({ score, cast, mid, ks, left });
    }
  }
  return out.sort((a, b) => a.score - b.score);
}

// The new piece. picks[i]: which answer of line i to use (default: choose()).
function convert(p, g, g2, picks = []) {
  const done = p.lines.map(() => new Map());
  const line = (i, total) => { if (!done[i].has(total)) done[i].set(total, adapt(p.lines[i], g, g2, p.flat, total)); return done[i].get(total); };
  let fail = null;
  for (const k of counts(p, g, g2).slice(0, 40)) { // rounding can use up a small piece: then the next mix is tried
    const got = assemble(p, g, g2, picks, k, line);
    if (got.piece) return got;
    fail ??= got;
  }
  return fail;
}
function assemble(p, g, g2, picks, k, line) {
  const all = p.lines.map((l, i) => line(i, k.ks[i]));
  if (all.some(a => !a.length)) return { fail: all.findIndex(a => !a.length) };
  const used = all.map((a, i) => a[picks[i]] ? picks[i] : choose(a, p.lines[i])), f = g.row / g2.row;
  const lines = p.lines.map((l, i) => {
    const a = all[i][used[i]], out = { ...l, start: a.start, steps: a.steps };
    if (l.kind === "neck") {
      out.centre = k.mid;
      const pair = p.flat && (l.start - l.centreRow) % 2 === 0;
      out.centreRow = l.centreRow < l.start || l.centre ? (pair ? near2(l.centreRow * f, a.start) : Math.max(1, Math.round(l.centreRow * f))) : a.start;
      while (out.centreRow > a.start) out.centreRow -= pair ? 2 : 1;
      if (l.centreRow < l.start && out.centreRow === a.start) out.centreRow = Math.max(1, a.start - (pair ? 2 : 1));
    }
    return out;
  });
  const lastRow = rowsOf({ ...p, castOn: k.cast, lines }).at(-1).r;
  let rows = p.flat ? near2(p.rows * f, p.rows) : Math.max(1, Math.round(p.rows * f));
  while (rows < lastRow) rows += p.flat ? 2 : 1;
  const old = rowsOf(p).at(-1);
  if (old.left === 0) rows = lastRow; // the last stitches are bound off in the last row
  const next = { ...p, castOn: k.cast, rows, lines };
  const table = rowsOf(next), lost = table.at(-1).sides.some((v, j) => v < 1 && old.sides[j] >= 1); // a shoulder of the pattern must not vanish
  return usedUp(next, table) || lost ? { fail: "empty" } : { piece: next, all, used, table };
}

// Outline in mm: list of closed shapes [[x, y], ...], y up, the middle of the cast-on edge is x = 0.
function outline(p, g) {
  const H = p.rows * g.row, sum = kinds => {
    const xs = [];
    for (const l of p.lines) if (kinds.includes(l.kind)) {
      let was = 0;
      for (const [r, c] of events(l)) { xs.push([r * g.row, l.way * (c - was) * (l.kind === "round" ? l.times / 2 : 1) * g.st]); was = c; }
    }
    return xs.sort((a, b) => a[0] - b[0]);
  };
  const edge = (moves, sign) => {
    let x = sign * p.castOn * g.st / 2;
    const pts = [[x, 0]];
    for (const [y, dx] of moves) { pts.push([x, y]); x += sign * dx; pts.push([x, y]); }
    pts.push([x, H]);
    return pts;
  };
  const right = edge(sum(["both", "right", "round"]), 1), left = edge(sum(["both", "left", "round"]), -1);
  const neck = p.lines.find(l => l.kind === "neck");
  let top = [];
  if (neck) {
    let x = neck.centre * g.st / 2, y = neck.centreRow * g.row, was = 0;
    const half = [[0, y], [x, y]];
    for (const [r, c] of events(neck)) { half.push([x, r * g.row]); x += (c - was) * g.st; was = c; half.push([x, r * g.row]); }
    half.push([x, H]);
    top = [...half.slice().reverse(), ...half.slice(1).map(([a, b]) => [-a, b])];
  }
  return [...right, ...top, ...left.reverse()];
}

if (typeof module !== "undefined") module.exports = { fold, moved, faults, usedUp, rowsOf, counts, convert, outline, near2 };
