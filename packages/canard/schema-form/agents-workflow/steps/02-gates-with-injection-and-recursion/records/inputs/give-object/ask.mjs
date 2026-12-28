import { ModelWorker } from '../../../../../../tools/model-scenes/model-worker.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const forms = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const out = new Array(forms.length); const why = {};
let next = 0;
await Promise.all(Array.from({ length: Number(process.argv[4] ?? 6) }, async () => {
  const w = new ModelWorker();
  while (next < forms.length) { const i = next++; try { out[i] = await w.complete(forms[i], true); } catch (e) { const m = String(e.message).replace(String(forms[i].name), '<form>').replace(/\d+/g, 'N').slice(0, 160); (why[m] ??= []).push(forms[i].name); } }
  w.stop();
}));
writeFileSync(process.argv[3], out.filter(Boolean).map((f) => JSON.stringify(f)).join('\n') + '\n');
console.log(out.filter(Boolean).length, 'answered', Object.entries(why).map(([m, n]) => n.length + ' ' + m + ' e.g. ' + n[0]).join('\n'));
