const n = Number(process.argv[2]);
const keys = Array.from({ length: n }, (_, i) => 'v' + i);
const a = {}; for (const k of keys) a[k] = 1;
// make the spread/assign sites megamorphic with many shapes
const shapes = Array.from({ length: 40 }, (_, s) => { const o = {}; for (let i = 0; i <= s % 9; i++) o['k' + s + '_' + i] = i; return o; });
const spread = (o) => ({ ...o });
const assign = (o) => Object.assign({}, o);
for (const s of shapes) { spread(s); assign(s); }
const R = 2000;
let t = performance.now(); for (let r = 0; r < R; r++) spread(a); const ts = (performance.now() - t) / R;
t = performance.now(); for (let r = 0; r < R; r++) assign(a); const tas = (performance.now() - t) / R;
const f = assign(a);
console.log(n, 'spread us', (ts * 1000).toFixed(2), 'assign us', (tas * 1000).toFixed(2), 'assign result fast', %HasFastProperties(f), 'spread result fast', %HasFastProperties(spread(a)));
