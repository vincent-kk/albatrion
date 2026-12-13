import { fileURLToPath as localPath } from 'node:url';
// Item 1 reduced case 2: a manual write to the loop's total.
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const term = (i: number) => `((../items)[${i}] === undefined ? 0 : ((../items)[${i}])["price"])`;
for (const pct of ['../price + ../../../total', '../../../total === 0 ? 0 : ../price * 100 / ../../../total']) {
  const schema = { type: 'object', properties: {
    items: { type: 'array', items: { type: 'object', properties: { price: { type: 'number' }, percent: { type: 'number', controls: { derived: pct } } } } },
    total: { type: 'number', controls: { derived: [0, 1].map(term).join(' + ') } },
  } };
  for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
    const out: string[] = [];
    try {
      const r = e.create(schema, { items: [{ price: 1 }, { price: 3 }] });
      out.push(JSON.stringify(r.value));
      r.find('/total').setValue(10); out.push(JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
      r.find('/items/0/price').setValue(2); out.push(JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
    } catch (error) { out.push(String(error)); }
    console.log(name + ' ' + pct + '\n' + out.join('\n'));
  }
}
