// Payment 1, C6 (5): blocks of 6 or more consecutive code lines (trimmed; blank, comment and import lines dropped)
// that occur in two places, among the added files and against the product publisher files given after `--`.
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2);
const cut = args.indexOf('--');
const added = cut < 0 ? args : args.slice(0, cut);
const product = cut < 0 ? [] : args.slice(cut + 1);
const W = 6;
const windows = new Map();
for (const file of [...added, ...product]) {
  const lines = readFileSync(file, 'utf8').split('\n').map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//') && !l.startsWith('*') && !l.startsWith('/**') && !l.startsWith('import ') && l !== '}' && l !== '});' && l !== '};');
  for (let i = 0; i + W <= lines.length; i++) {
    const key = lines.slice(i, i + W).join('\n');
    const at = windows.get(key) ?? [];
    at.push(`${file.replace(/.*\/(calculate|engine)\//, '$1/')}:${i}`);
    windows.set(key, at);
  }
}
let count = 0;
for (const [key, at] of windows) if (at.length > 1 && at.some((x) => !x.startsWith('engine/') || true)) {
  const inAdded = at.filter((x) => x.startsWith('calculate/'));
  if (!inAdded.length) continue;
  count++;
  console.log(`DUP x${at.length}: ${at.join(', ')}\n  ${key.split('\n')[0].slice(0, 100)}`);
}
console.log(`duplicated 6-line windows involving added files: ${count}`);
