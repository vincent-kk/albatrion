// node calls.mjs <bundle> <size> <out.json>: how often each function runs in one operation of each form (the third of its kind), no optimization
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { setFlagsFromString } from 'node:v8';
import { pathToFileURL } from 'node:url';
import { forms } from './forms.mjs';
for (const flag of ['--no-opt', '--no-maglev', '--no-sparkplug']) setFlagsFromString(flag);
const session = new Session(); session.connect(); await session.post('Profiler.enable'); await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const { __measure: engine, ValidationMode } = await import(pathToFileURL(process.argv[2]).href); const size = Number(process.argv[3]);
const open = (jsonSchema, defaultValue) => { const root = engine.buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: ValidationMode.None }); engine.mountFieldNode(root); void root.value; void root.outputValue; return root; };
const count = async (act) => { await session.post('Profiler.takePreciseCoverage'); act(); const { result } = await session.post('Profiler.takePreciseCoverage'); const rows = {};
  for (const { url, functions } of result) if (!url.startsWith('node:') && !url.endsWith('calls.mjs') && !url.endsWith('forms.mjs')) for (const { functionName, ranges } of functions) if (ranges[0].count) { const key = `${functionName || '(anonymous)'}${url === pathToFileURL(process.argv[2]).href ? '' : '@' + url.split('/').pop()}`; rows[key] = (rows[key] ?? 0) + ranges[0].count; } return rows; };
const all = {};
for (const [name, form] of Object.entries(forms)) {
  open(form.schema(size), form.value(size)); const schema = form.schema(size); open(schema, form.value(size)); const fresh = form.schema(size);
  all[`${name}\topen first`] = await count(() => open(fresh, form.value(size)));
  all[`${name}\topen again`] = await count(() => open(schema, form.value(size)));
  for (const [what, input] of Object.entries(form.inputs)) { const root = open(schema, form.value(size)); const act = input(size)(root); for (let i = 2; i < 6; i++) { act(i); void root.value; void root.outputValue; } all[`${name}\t${what}`] = await count(() => { act(6); void root.value; void root.outputValue; act(7); void root.value; void root.outputValue; }); }
}
writeFileSync(process.argv[4], JSON.stringify(all)); process.exit(0);
