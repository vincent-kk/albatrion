const n = Number(process.argv[2]); const mode = process.argv[3]; const reps = Number(process.argv[4] ?? 30);
const keys = Array.from({ length: n }, (_, i) => 'field' + i);
let total = 0, copyT = 0, last;
for (let r = 0; r < reps; r++) {
  const vals = keys.map(() => r);
  const t = performance.now();
  let o;
  if (mode === 'keyed') { o = {}; for (let i = 0; i < n; i++) o[keys[i]] = vals[i]; }
  else if (mode === 'entries') { const e = []; for (let i = 0; i < n; i++) e.push([keys[i], vals[i]]); o = Object.fromEntries(e); }
  else if (mode === 'keyed+spread') { const k = {}; for (let i = 0; i < n; i++) k[keys[i]] = vals[i]; o = { ...k }; }
  total += performance.now() - t;
  const t2 = performance.now(); const c = { ...o }; c[keys[0]] = -1; copyT += performance.now() - t2; last = o;
}
console.log(n, mode, 'build us', (total / reps * 1000).toFixed(1), 'first copy us', (copyT / reps * 1000).toFixed(1), 'fast', %HasFastProperties(last));
