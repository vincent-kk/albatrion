const n = Number(process.argv[2]);
const keys = Array.from({ length: n }, (_, i) => 'field' + i);
const R = 300; let tSpread = 0, tLoop = 0;
for (let r = 0; r < R; r++) {
  const a = {}; for (const k of keys) a[k] = r;
  let t = performance.now(); const b = { ...a }; tSpread += performance.now() - t;
  const a2 = {}; for (const k of keys) a2[k] = r;
  t = performance.now(); const c = {}; for (const k in a2) c[k] = a2[k]; tLoop += performance.now() - t;
}
console.log(n, 'spread of keyed-built us', (tSpread / R * 1000).toFixed(1), 'for-in keyed copy us', (tLoop / R * 1000).toFixed(1));
