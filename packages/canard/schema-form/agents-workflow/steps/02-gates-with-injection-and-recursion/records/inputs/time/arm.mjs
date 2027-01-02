// node --expose-gc arm.mjs <bundle>: one engine in a process of its own; answers one request a line. Started by series.mjs.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { forms } from './forms.mjs';
const { __measure: engine, ValidationMode } = await import(pathToFileURL(process.argv[2]).href);
const open = (jsonSchema, defaultValue) => { const root = engine.buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: ValidationMode.None }); engine.mountFieldNode(root); void root.value; void root.outputValue; return root; };
const clock = () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; };
const kept = new Map(); let count = 0;
const read = (root) => JSON.stringify([root.value, root.outputValue]);
const run = { form: null };
for await (const line of createInterface({ input: process.stdin })) {
  const { form: name, size, what, ops, check } = JSON.parse(line);
  const form = forms[name]; let answer;
  try {
    if (check) {
      const root = open(form.schema(size), form.value(size)); const seen = [read(root)];
      if (form.inputs[what]) { const act = form.inputs[what](size)(root); for (let i = 2; i < 6; i++) { act(i); seen.push(read(root)); } }
      answer = { seen: seen.join('\n') };
    } else if (what === 'open first') {
      const given = Array.from({ length: ops }, () => [form.schema(size), form.value(size)]); globalThis.gc();
      const start = clock(); for (const [schema, value] of given) open(schema, value); answer = { ms: clock() - start };
    } else if (what === 'open again') {
      const key = `${name} ${size}`; if (!kept.has(key)) { const schema = form.schema(size); open(schema, form.value(size)); kept.set(key, schema); }
      const schema = kept.get(key); const given = Array.from({ length: ops }, () => form.value(size)); globalThis.gc();
      const start = clock(); for (const value of given) open(schema, value); answer = { ms: clock() - start };
    } else {
      const key = `${name} ${size} ${what}`; if (run.key !== key) { const root = open(form.schema(size), form.value(size)); run.key = key; run.root = root; run.act = form.inputs[what](size)(root); }
      globalThis.gc();
      const { act, root } = run; const start = clock(); for (let i = 0; i < ops; i++) { act(count++); void root.value; void root.outputValue; } answer = { ms: clock() - start };
      if (count % 2) count++;
    }
  } catch (error) { answer = { error: String(error?.message ?? error).slice(0, 160) }; }
  process.stdout.write(JSON.stringify(answer) + '\n');
}
