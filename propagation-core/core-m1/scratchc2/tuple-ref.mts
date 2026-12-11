// Item 4: tuple readings of the reference on reduced cases (prefixItems + items; legacy items + additionalItems).
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const engines: [string, any][] = [['reference', referenceEngine]];
if (process.argv[2]) engines.push(['probe', (await import(process.argv[2])).probeEngine]);
const schemas = {
  modern: { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'number', default: 1 }, { type: 'string', default: 'd' }], items: { type: 'boolean' } } } },
  legacy: { type: 'object', properties: { t: { type: 'array', items: [{ type: 'number', default: 1 }, { type: 'object', properties: { k: { type: 'number' }, j: { type: 'number', controls: { derived: '../k + 1' } } } }], additionalItems: { type: 'number', default: 0 } } } },
};
for (const [name, schema] of Object.entries(schemas)) for (const [en, e] of engines) {
  const out: string[] = [];
  try {
    const r = e.create(schema, name === 'modern' ? { t: [5, 'x', true] } : { t: [5, { k: 2 }, 3] });
    out.push(JSON.stringify(r.value));
    const t = () => r.find('/t');
    t().remove(0); out.push('remove0 ' + JSON.stringify(r.value));
    t().insert(0, name === 'modern' ? 7 : 8); out.push('insert0 ' + JSON.stringify(r.value));
    t().push(name === 'modern' ? false : 4); out.push('push ' + JSON.stringify(r.value));
    t().remove(2); out.push('remove2 ' + JSON.stringify(r.value));
    t().setValue([9]); out.push('whole[9] ' + JSON.stringify(r.value));
    t().setValue([]); out.push('whole[] ' + JSON.stringify(r.value));
    t().setValue(name === 'modern' ? [1, 'a', true, false] : [1, { k: 5 }, 6, 7]); out.push('whole4 ' + JSON.stringify(r.value));
    t().pop(); out.push('pop ' + JSON.stringify(r.value));
    t().remove(0); out.push('remove0 ' + JSON.stringify(r.value));
  } catch (err) { out.push(String(err).slice(0, 200)); }
  console.log(`${name} ${en}\n  ` + out.join('\n  '));
}
