// How far do the usual habits miss the shape? Typical shapings, crossed with ordinary gauge differences.
const fs = require("fs"), path = require("path");
const M = { exports: {} };
new Function("module", fs.readFileSync(path.join(__dirname, "../core.js"), "utf8"))(M);
const { events, stairs, distance, adapt, choose, followed, rounded } = M.exports;
const L = {
  "raglan 28x every 2nd": { start: 1, steps: [{ by: 1, every: 2, times: 28 }] },
  "sleeve 6x8th 8x6th": { start: 9, steps: [{ by: 1, every: 8, times: 6 }, { by: 1, every: 6, times: 8 }] },
  "armhole 4,3,2,1x2nd": { start: 1, steps: [{ by: 4, every: 2, times: 1 }, { by: 3, every: 2, times: 1 }, { by: 2, every: 2, times: 2 }, { by: 1, every: 2, times: 4 }] },
  "V neck 10x2nd 8x4th": { start: 1, steps: [{ by: 1, every: 2, times: 10 }, { by: 1, every: 4, times: 8 }] },
  "waist 5x10th": { start: 11, steps: [{ by: 1, every: 10, times: 5 }] },
};
const g = { st: 100 / 22, row: 100 / 28 };
const med = a => a.sort((x, y) => x - y)[a.length >> 1].toFixed(1), mx = a => Math.max(...a).toFixed(1);
for (const [name, line] of Object.entries(L)) {
  const A = stairs(events(line), g.st, g.row), f = [], r = [], x = [], n = []; let ms = 0;
  for (const s of [20, 21, 22, 23, 24]) for (const w of [25, 26, 27, 29, 30, 31, 32]) {
    const g2 = { st: 100 / s, row: 100 / w }, K = events(line).at(-1)[1], total = Math.round(K * g.st / g2.st);
    const d = l => distance(A, stairs(events(l), g2.st, g2.row));
    f.push(d(followed(line))); r.push(d(rounded(line, g, g2, true)));
    const t = Date.now(), all = adapt(line, g, g2, true, total); ms = Math.max(ms, Date.now() - t);
    const pick = all[choose(all, line)];
    const real = d(pick); if (Math.abs(real - pick.e) > 0.05) console.log("MISMATCH", name, s, w, real, pick);
    x.push(pick.e); n.push(pick.cost);
  }
  console.log(name.padEnd(22), "mm off, median/max: as written", med(f), mx(f), "| rounded", med(r), mx(r), "| ours", med(x), mx(x), "cost max", Math.max(...n), "| slowest ms", ms);
}
