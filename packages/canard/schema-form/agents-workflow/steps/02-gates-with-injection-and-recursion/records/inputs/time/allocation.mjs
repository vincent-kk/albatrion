// node --expose-gc --max-semi-space-size=128 allocation.mjs <bundle> <size>: bytes allocated by one operation, no collection in between
import { pathToFileURL } from 'node:url';
import { forms } from './forms.mjs';
const { __measure: engine, ValidationMode } = await import(pathToFileURL(process.argv[2]).href); const size = Number(process.argv[3]);
const open = (jsonSchema, defaultValue) => { const root = engine.buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: ValidationMode.None }); engine.mountFieldNode(root); void root.value; void root.outputValue; return root; };
const measure = (act, ops) => { for (let i = 0; i < 40; i++) act(i); let least = Infinity; for (let k = 0; k < 5; k++) { globalThis.gc(); const start = process.memoryUsage().heapUsed; for (let i = 0; i < ops; i++) act(i); least = Math.min(least, (process.memoryUsage().heapUsed - start) / ops); } return Math.round(least); };
const out = {};
for (const [name, form] of Object.entries(forms)) { const schema = form.schema(size); out[`${name}: open`] = measure(() => open(schema, form.value(size)), 6); for (const [what, input] of Object.entries(form.inputs)) { const root = open(schema, form.value(size)); const act = input(size)(root); out[`${name}: ${what}`] = measure((i) => { act(i); void root.value; void root.outputValue; }, 40); } }
console.log(JSON.stringify(out)); process.exit(0);
