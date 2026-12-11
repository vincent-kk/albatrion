const n = Number(process.argv[2]);
const keys = Array.from({ length: n }, (_, i) => 'v' + i);
const vals = keys.map((_, i) => i);
const R = 3000;
let t = performance.now(); for (let r = 0; r < R; r++) { const o = {}; for (let i = 0; i < n; i++) o[keys[i]] = vals[i]; } const a = (performance.now() - t) / R;
t = performance.now(); for (let r = 0; r < R; r++) { const e = []; for (let i = 0; i < n; i++) e.push([keys[i], vals[i]]); Object.fromEntries(e); } const b = (performance.now() - t) / R;
console.log(n, 'keyed build us', (a * 1000).toFixed(2), 'fromEntries build us', (b * 1000).toFixed(2));
