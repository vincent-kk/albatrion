import { fileURLToPath as localPath } from 'node:url';
// Item 4 reduced cases: an object moving into a position of another object template; a value shifting into a prefix place.
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(`${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const prefix = [{ type: 'number' }, { type: 'string' }, { type: 'object', properties: { k: { type: 'number' }, j: { type: 'number', controls: { derived: '../k + 1' } } } }];
for (const tail of [{ type: 'object', properties: { k: { type: 'number' }, m: { type: 'string' } } }, { type: 'boolean' }]) {
  const schema = { type: 'object', properties: { t: { type: 'array', prefixItems: prefix, items: tail } } };
  for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
    const out: string[] = [];
    try {
      const r = e.create(schema, { t: [1, 'a', { k: -3 }, tail.type === 'boolean' ? true : { k: 9 }] });
      out.push(JSON.stringify(r.value));
      r.find('/t').insert(2, true); out.push('insert2 ' + JSON.stringify(r.value));
      r.find('/t').remove(0); out.push('remove0 ' + JSON.stringify(r.value));
      r.find('/t').insert(0, null); out.push('insert0 null ' + JSON.stringify(r.value));
    } catch (err) { out.push(String(err).slice(0, 150)); }
    console.log(`${tail.type} ${name}: ` + out.join(' | '));
  }
}
