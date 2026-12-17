import { fileURLToPath as localPath } from 'node:url';
// Item 1 reduced case: total sums the items' prices (reads the array's output), each item's percent reads total.
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const K = 4;
const term = (i: number) => `((../items)[${i}] === undefined ? 0 : ((../items)[${i}])["price"])`;
const schema = { type: 'object', properties: {
  total: { type: 'number', controls: { derived: Array.from({ length: K }, (_, i) => term(i)).join(' + ') } },
  items: { type: 'array', items: { type: 'object', properties: {
    price: { type: 'number' },
    percent: { type: 'number', controls: { derived: '../../../total === 0 ? 0 : ../price * 100 / ../../../total' } } } } },
} };
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
  const out: string[] = [];
  try {
    const r = e.create(schema, { items: [{ price: 1 }, { price: 3 }] });
    out.push(JSON.stringify(r.value));
    r.find('/items/1/price').setValue(7); out.push(JSON.stringify(r.value));
    r.find('/items').push({ price: 2 }); out.push(JSON.stringify(r.value));
    r.find('/items').remove(0); out.push(JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
  } catch (error) { out.push(String(error)); }
  console.log(name + '\n' + out.join('\n'));
}
