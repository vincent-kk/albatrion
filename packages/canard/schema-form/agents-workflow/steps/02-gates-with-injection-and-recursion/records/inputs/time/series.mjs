// node series.mjs <base bundle> <tip bundle> <copy of the tip bundle> <sizes> <process sets> <rounds> <out.json> [forms]
// Main-thread CPU time of the three. The two tips are separate files, so that neither shares compiled state with the other.
// One arm works at a time, base tip copy copy tip base in a round; every set starts three new processes for each form.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { createInterface } from 'node:readline';
import { forms } from './forms.mjs';
const [base, tipBundle, copyBundle, sizes, sets, rounds, out, only] = process.argv.slice(2);
const SLOT = Number(process.env.SLOT ?? 8);
const BUNDLES = [base, tipBundle, copyBundle];
const start = (bundle) => {
  const child = spawn(process.execPath, ['--expose-gc', new URL('./arm.mjs', import.meta.url).pathname, bundle], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  return { ask: async (request) => { child.stdin.write(JSON.stringify(request) + '\n'); return JSON.parse((await lines.next()).value); }, stop: () => child.kill() };
};
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2; };
const load = [loadavg()]; const cells = new Map(); const names = only ? only.split(',') : Object.keys(forms);
for (const size of sizes.split(',').map(Number)) for (let set = 0; set < Number(sets); set++) for (const name of names) {
  const arms = BUNDLES.map(start);
  for (const what of ['open first', 'open again', ...Object.keys(forms[name].inputs)]) {
    const cell = { form: name, size, what }; let ops = 1;
    for (let warmed = 0; warmed < 120; ) { let ms = 0; for (const arm of arms) ms = Math.max(ms, (await arm.ask({ ...cell, ops })).ms); warmed += ms; if (ms < SLOT) ops = Math.max(ops + 1, Math.min(ops * 4, Math.ceil((ops * SLOT) / Math.max(ms, 0.01)))); else if (ms > 2 * SLOT && ops > 1) ops = Math.max(1, Math.ceil((ops * SLOT) / ms)); }
    const tip = [], copy = [];
    for (let round = 0; round < Number(rounds); round++) {
      const sums = [0, 0, 0]; const order = [0, 1, 2].map((i) => (i + round + set) % 3);
      for (const i of [...order, ...order.reverse()]) sums[i] += (await arms[i].ask({ ...cell, ops })).ms;
      tip.push(sums[1] / sums[0]); copy.push(sums[2] / sums[0]);
    }
    const key = `${size}\t${name}\t${what}`; const row = cells.get(key) ?? { key, tip: [], copy: [] }; row.tip.push(median(tip)); row.copy.push(median(copy)); cells.set(key, row);
  }
  for (const arm of arms) arm.stop();
}
load.push(loadavg());
const show = [...cells.values()].map(({ key, tip, copy }) => { const all = [...tip, ...copy]; return { key, ratio: median(all), low: Math.min(...all), high: Math.max(...all), copies: median(copy) / median(tip), tip, copy }; });
writeFileSync(out, JSON.stringify({ load, show }));
console.log(`load ${load.map((l) => l.map((x) => x.toFixed(0)).join('/')).join(' -> ')}`);
for (const r of show) console.log(`${r.key}\t${r.ratio.toFixed(3)}\t${r.low.toFixed(2)}-${r.high.toFixed(2)}\tcopy/tip ${r.copies.toFixed(3)}`);
