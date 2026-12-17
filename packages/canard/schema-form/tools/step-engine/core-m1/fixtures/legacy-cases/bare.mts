import { fileURLToPath as localPath } from 'node:url';
// Item 8 reduced case: a bare array (no items) with undeclared content of every kind.
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const schema = { type: 'object', properties: { arr: { type: 'array' }, n: { type: 'number', controls: { derived: '(../arr)["length"]' } },
  box: { type: 'object', properties: { inner: { type: 'array' } } } } };
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
  const out: string[] = [];
  try {
    const r = e.create(schema, { arr: [1, 'x', { a: 1 }, [2], null, ''], box: { inner: [] } });
    out.push(JSON.stringify(r.value) + ' find0=' + JSON.stringify(r.find('/arr/0')?.value ?? 'none'));
    if (process.argv.includes('verbs')) {
      r.find('/arr').push({ b: 2 }); out.push('push ' + JSON.stringify(r.value));
      r.find('/arr').remove(0); out.push('remove0 ' + JSON.stringify(r.value));
    }
    r.find('/arr').setValue('scalar'); out.push('scalar ' + JSON.stringify(r.value));
    r.find('/arr').setValue([7]); out.push('[7] ' + JSON.stringify(r.value));
    r.find('/box/inner').setValue([[1], {}]); out.push('inner ' + JSON.stringify(r.value));
    r.setValue({ arr: [] }); out.push('root ' + JSON.stringify(r.value));
  } catch (err) { out.push(String(err).slice(0, 150)); }
  console.log(name + '\n  ' + out.join('\n  '));
}
