// node --expose-gc profile.mjs <base bundle> <tip bundle> <form> <size> <what> [seconds], with NODE_ENV=production: samples both in this process
// by turns and prints the time per operation by function. Both share the process, so read its shares and not its ratio.
import { Session } from 'node:inspector/promises';
import { pathToFileURL } from 'node:url';
import { forms } from './forms.mjs';
const [baseBundle, tipBundle, name, sizeText, what, seconds = '6'] = process.argv.slice(2); const size = Number(sizeText); const form = forms[name];
const session = new Session(); session.connect(); await session.post('Profiler.enable'); await session.post('Profiler.setSamplingInterval', { interval: 100 });
const clock = () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; };
const arms = [];
for (const bundle of [baseBundle, tipBundle]) {
  const { __measure: engine, ValidationMode } = await import(pathToFileURL(bundle).href);
  const open = (jsonSchema, defaultValue) => { const root = engine.buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: ValidationMode.None }); engine.mountFieldNode(root); void root.value; void root.outputValue; return root; };
  const schema = form.schema(size); let act; let i = 0;
  if (what === 'open again') act = () => open(schema, form.value(size)); else { const root = open(schema, form.value(size)); const input = form.inputs[what](size)(root); act = () => { input(i++); void root.value; void root.outputValue; }; }
  arms.push({ bundle, act, self: new Map(), ops: 0, ms: 0 });
}
for (const { act } of arms) { const end = clock() + 700; while (clock() < end) act(); }
const slices = Number(seconds) * 4;
await session.post('Profiler.start');
for (let slice = 0; slice < slices; slice++) for (const arm of slice % 2 ? arms : [...arms].reverse()) { const start = clock(); let ops = 0; while (clock() - start < 125) { arm.act(); ops++; } arm.ms += clock() - start; arm.ops += ops; }
const { profile } = await session.post('Profiler.stop');
const by = new Map(profile.nodes.map((node) => [node.id, node])); for (const node of profile.nodes) for (const child of node.children ?? []) by.get(child).parent = node;
const [base, tip] = arms; for (const arm of arms) arm.whole = new Map();
const label = ({ functionName, url }) => `${(functionName || '(anonymous)').replace(/\$\d+$/, '')}${(url === pathToFileURL(baseBundle).href || url === pathToFileURL(tipBundle).href) || !url ? '' : '@' + url.split('/').pop().replace('.mjs', '')}`;
let last;
profile.samples.forEach((id, k) => {
  const stack = []; for (let node = by.get(id); node; node = node.parent) stack.push(node);
  const owner = stack.some(({ callFrame }) => callFrame.url === pathToFileURL(baseBundle).href) ? base : stack.some(({ callFrame }) => callFrame.url === pathToFileURL(tipBundle).href) ? tip : by.get(id).callFrame.functionName === '(garbage collector)' ? last : undefined;
  if (!owner) return; last = owner; const add = (map, key) => map.set(key, (map.get(key) ?? 0) + profile.timeDeltas[k]);
  add(owner.self, label(by.get(id).callFrame)); for (const key of new Set(stack.map(({ callFrame }) => label(callFrame)))) add(owner.whole, key);
});
const cpu = (arm) => (arm.ms / arm.ops) * 1000; const sum = (arm) => [...arm.self.values()].reduce((a, b) => a + b, 0);
console.log(`${name} ${size}, ${what}: ${cpu(base).toFixed(1)} and ${cpu(tip).toFixed(1)} us of CPU an operation, ratio ${(cpu(tip) / cpu(base)).toFixed(3)}; shares below are of the time of base`);
// Samples count wall time; scale them to the CPU time of the arm.
const per = (arm, map, key) => ((map.get(key) ?? 0) / sum(arm)) * cpu(arm);
for (const [title, pick, count] of [['self', 'self', 14], ['with all below', 'whole', 24]]) {
  const rows = [...new Set([...base[pick].keys(), ...tip[pick].keys()])].map((key) => { const a = per(base, base[pick], key), b = per(tip, tip[pick], key); return [key, a, b, b - a]; }).sort((x, y) => Math.abs(y[3]) - Math.abs(x[3]));
  console.log(` ${title}: ` + rows.slice(0, count).map(([key, a, b, d]) => `${key} ${(100 * a / cpu(base)).toFixed(1)}->${(100 * b / cpu(base)).toFixed(1)}`).join(', '));
}
process.exit(0);
