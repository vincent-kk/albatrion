// node scratch6d/dist.mjs <tables-a.md> <tables-b.md>: distance tests (DETAIL lines: failures on core roots that are
// neither internals readers nor baseline failures) only in a, only in b.
import { readFileSync } from 'node:fs';
const read = (p) => new Set(readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('DETAIL ')).map((l) => l.slice(7)));
const [a, b] = process.argv.slice(2).map(read);
console.log(`a ${a.size} b ${b.size}`);
for (const x of a) if (!b.has(x)) console.log('only a: ' + x.slice(0, 200));
for (const x of b) if (!a.has(x)) console.log('only b: ' + x.slice(0, 200));
