// FormTreu engine: rewrite the shaping of a knitting pattern for another gauge.
// A shaping line is {start, steps:[{by, every, times}]}: the first action happens in row `start`,
// every further action `every` rows after the one before. Lengths are millimetres.
// The edge is a staircase: after row r (height r * rowMm) the line has moved c stitches (c * stMm).

const TINY = 1e-7;

function events(line) {
  const out = [];
  let r = null, c = 0;
  const act = s => { r = r === null ? line.start : r + s.every; c += s.by; out.push([r, c]); };
  // a step is {by, every, times} or an alternation {unit: [such steps], times}
  for (const s of line.steps) for (let i = 0; i < s.times; i++) {
    if (!s.unit) act(s);
    else for (const u of s.unit) for (let j = 0; j < u.times; j++) act(u);
  }
  return out;
}

// Staircase as heights and widths in mm. at(y) counts actions at heights <= y, before(y) those < y.
function stairs(evs, st, row) {
  const ys = evs.map(e => e[0] * row), xs = evs.map(e => e[1] * st);
  const look = (y, strict) => {
    let a = 0, b = ys.length;
    while (a < b) { const m = (a + b) >> 1; if (strict ? ys[m] < y - TINY : ys[m] <= y + TINY) a = m + 1; else b = m; }
    return a ? xs[a - 1] : 0;
  };
  return { at: y => look(y, false), before: y => look(y, true), ys, end: xs[xs.length - 1] ?? 0 };
}

// Distance of two staircases: the smallest e with  A(y-e)-e <= B(y) <= A(y+e)+e  for every height y.
// So no point of one edge is further than e across or e up from the other edge.
// The first and the last action must also lie within e of their old heights.
function inTube(A, B, e) {
  if (Math.abs(A.ys[0] - B.ys[0]) > e + TINY || Math.abs(A.ys[A.ys.length - 1] - B.ys[B.ys.length - 1]) > e + TINY) return false;
  for (const y of [...B.ys, ...A.ys.map(v => v + e), ...A.ys.map(v => v - e)]) {
    for (const f of ["at", "before"]) {
      const b = B[f](y);
      if (b < A[f](y - e) - e - TINY || b > A[f](y + e) + e + TINY) return false;
    }
  }
  return true;
}
function distance(A, B) {
  let lo = 0, hi = Math.max(A.end, B.end, ...A.ys, ...B.ys, 1);
  if (inTube(A, B, 0)) return 0;
  while (hi - lo > 0.005) { const m = (lo + hi) / 2; if (inTube(A, B, m)) hi = m; else lo = m; }
  return hi;
}

const LATE = { late: true };
// Simplest instruction that takes `total` stitches and stays in the tube. A plain rhythm costs 1,
// an alternation of two neighbouring rhythms costs 2. rule: {sizes, everies, starts, turns}.
// Returns {start, steps, cost} or null; the search over all instructions up to cost `most` is complete.
function fewest(A, e, st, row, total, rule, most, until = Infinity) { // after `until` it gives up and returns LATE
  // allowed stitch counts in force from just after row r until row q (exclusive)
  const low = new Map(), high = new Map();
  const bound = r => { // for y in [r, r+1): B(y)=c needs c >= A.at(y-e)-e at the end and c <= A.at(y+e)+e at the start
    if (!low.has(r)) {
      low.set(r, A.before((r + 1) * row - e) - e - TINY);
      high.set(r, A.at(r * row + e) + e + TINY);
    }
  };
  const ok = (r, c) => { bound(r); const x = c * st; return x >= low.get(r) && x <= high.get(r); };
  const endY = A.ys[A.ys.length - 1], last = Math.floor((endY + e + TINY) / row), soon = Math.ceil((endY - e - TINY) / row);
  // both bounds only rise with the row, so the ends decide
  const hold = (r, q, c) => q <= r || (bound(r), bound(q - 1), c * st <= high.get(r) && c * st >= low.get(q - 1));
  const rest = r => { return r >= soon && hold(r, last + 2, total); };
  // layers[k]: places (row, stitches) that can be reached with cost k and not with less
  const layers = [], seen = new Set();
  let found = null;
  const grow = (from, r, c, turn, list) => {
    let rr = r, cc = c, fresh = !from;
    for (let m = 1; ; m++) {
      for (const u of turn.flat) {
        const q = fresh ? rr : rr + u.every;
        if (!fresh && !hold(rr, q, cc)) return;
        fresh = false;
        rr = q; cc += u.by;
        if (cc > total || rr > last || !ok(rr, cc)) return;
      }
      const node = { r: rr, c: cc, turn, times: m, from, start: from ? from.start : r };
      if (cc === total) { if (rest(rr)) found = node; return; }
      const key = rr * 65536 + cc;
      if (!seen.has(key)) { seen.add(key); list.push(node); }
    }
  };
  const begins = rule.starts.filter(s => Math.abs(s * row - A.ys[0]) <= e + TINY && hold(0, s, 0));
  for (let cost = 1; cost <= most; cost++) {
    const list = layers[cost] = [];
    for (const turn of rule.turns) {
      if (turn.cost > cost) continue;
      if (Date.now() > until) return LATE;
      if (turn.cost === cost) for (const s of begins) { grow(null, s, 0, turn, list); if (found) break; }
      else for (const n of layers[cost - turn.cost]) { grow(n, n.r, n.c, turn, list); if (found) break; }
      if (found) {
        const steps = [];
        for (let n = found; n; n = n.from) steps.unshift(n.turn.unit.length === 1 ? { ...n.turn.unit[0], times: n.times } : { unit: n.turn.unit, times: n.times });
        return { start: found.start, steps, cost };
      }
    }
  }
  return null;
}

// Plain rhythms first, then alternations: u times one rhythm, once a neighbouring one.
function turns(sizes, everies) {
  const out = [];
  for (const by of sizes) for (const every of everies) out.push({ cost: 1, unit: [{ by, every, times: 1 }] });
  const pair = (a, b) => {
    for (let u = 1; u <= 9; u++) {
      out.push({ cost: 2, unit: [{ ...a, times: u }, { ...b, times: 1 }] });
      out.push({ cost: 2, unit: [{ ...b, times: 1 }, { ...a, times: u }] });
      if (u > 1) out.push({ cost: 2, unit: [{ ...b, times: u }, { ...a, times: 1 }] }, { cost: 2, unit: [{ ...a, times: 1 }, { ...b, times: u }] });
    }
  };
  const near = [...sizes].sort((a, b) => a - b);
  for (const by of near) everies.forEach((n, i) => { if (i) pair({ by, every: everies[i - 1] }, { by, every: n }); });
  for (const every of everies) near.forEach((k, i) => { if (i) pair({ by: near[i - 1], every }, { by: k, every }); });
  for (const t of out) t.flat = t.unit.flatMap(u => Array(u.times).fill(u));
  return out;
}

// Rows in which the first action may happen, and the rhythms that are allowed.
// flat: actions stay on the side (right or wrong) where the pattern has them.
function rules(line, st, row, st2, row2, flat, total, extra) {
  const even = flat && events(line).every(v => (v[0] - line.start) % 2 === 0); // where the actions are, not what the steps say
  const minEvery = Math.min(...line.steps.map(s => s.every)), step = even ? 2 : 1;
  const maxEvery = Math.ceil(Math.max(...line.steps.map(s => s.every * row / row2)) * 1.5) + 4;
  const everies = [];
  for (let n = Math.max(step, Math.min(minEvery, even ? 2 : 1)); n <= maxEvery; n += step) everies.push(n);
  const sizes = new Set([1]);
  for (const s of line.steps) for (const k of [Math.floor(s.by * st / st2), Math.ceil(s.by * st / st2), s.by]) if (k > 0) sizes.add(k);
  const want = line.start * row / row2, starts = [];
  for (let s = 1; s <= want + 60; s++) if (!even || (s - line.start) % 2 === 0) starts.push(s);
  starts.sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
  if (extra) sizes.add(Math.max(...sizes) + 1);
  const use = [...sizes].filter(k => k <= total);
  return { sizes: use, everies, starts, turns: turns(use, everies) };
}

// No answer means: none within 40 mm or the size of the shaping itself.
// All useful answers for one line, from the simplest to the most exact:
// [{cost, e, start, steps}] where e (mm) is the smallest possible distance at that cost.
// If the pattern's own step sizes are too slow for the new rows, one stitch more per action is allowed.
const GOOD = 5; // mm
const BUDGET = 2000; // ms for one line; only absurd inputs need it
function adapt(line, g, g2, flat, total) {
  const plain = answers(line, g, g2, flat, total, false);
  if (plain.length && plain[plain.length - 1].e <= GOOD) return plain;
  const more = answers(line, g, g2, flat, total, true);
  return !plain.length || (more.length && more[more.length - 1].e < plain[plain.length - 1].e - 0.3) ? more : plain;
}
// The answer to show first: as many rhythms as the pattern itself has, more only if that misses GOOD.
const choose = (all, line) => {
  const i = all.findIndex(q => q.e <= GOOD);
  if (i < 0) return all.length - 1;
  let k = i;
  while (k + 1 < all.length && all[k + 1].cost <= line.steps.length) k++;
  return k;
};
function answers(line, g, g2, flat, total, extra) {
  const A = stairs(events(line), g.st, g.row), rule = rules(line, g.st, g.row, g2.st, g2.row, flat, total, extra);
  const out = [], until = Date.now() + BUDGET;
  const top = Math.max(40, A.end, A.ys[A.ys.length - 1]);
  let lastE = Infinity;
  for (let b = 1; b <= 5; b++) {
    let lo = 0, hi = Math.min(top, lastE), best = fewest(A, hi, g2.st, g2.row, total, rule, b, until), cut = best === LATE;
    if (cut) { out.forEach(q => { q.cut = true; }); break; }
    if (!best) continue;
    while (hi - lo > 0.02) {
      const m = (lo + hi) / 2, got = fewest(A, m, g2.st, g2.row, total, rule, b, until);
      if (got === LATE) { cut = true; break; }
      if (got) { best = got; hi = m; } else lo = m;
    }
    if (hi < lastE - 0.3) {
      out.push({ cost: best.cost, sizes: rule.sizes, e: hi, start: best.start, steps: best.steps, ...(cut && { cut }) });
      lastE = hi;
    }
    if (cut) break;
  }
  return out;
}

// What people do without a tool. Both return a line.
const followed = line => line;                                   // knit the numbers as written
const rounded = (line, g, g2, flat) => ({                        // scale and round every number by itself
  start: Math.max(1, Math.round(line.start * g.row / g2.row)),
  steps: line.steps.map(s => {
    const unit = flat && s.every % 2 === 0 ? 2 : 1;
    const many = s.by > 1, q = g.st / g2.st;
    return { by: many ? Math.max(1, Math.round(s.by * q)) : 1, every: Math.max(unit, unit * Math.round(s.every * g.row / g2.row / unit)), times: many ? s.times : Math.max(1, Math.round(s.times * q)) };
  }),
});

if (typeof module !== "undefined") module.exports = { events, stairs, inTube, distance, fewest, turns, rules, adapt, choose, GOOD, followed, rounded };
