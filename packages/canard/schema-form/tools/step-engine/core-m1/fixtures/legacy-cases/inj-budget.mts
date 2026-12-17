import { fileURLToPath as localPath } from 'node:url';
// Item 7 reduced case: two rules writing each other (the injection chain limit, MODEL 285-316).
const P = localPath(new URL('../..', import.meta.url));
const { probeEngine } = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const schema = { type: 'object', properties: {
  a: { type: 'number', controls: { injectTo: (v: unknown) => (typeof v === 'number' ? { '../b': v + 1 } : {}) } },
  b: { type: 'number', controls: { injectTo: (v: unknown) => (typeof v === 'number' ? { '../a': v + 1 } : {}) } },
  c: { type: 'number' }, d: { type: 'number', controls: { derived: '../c * 2' } } } };
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine]] as const) {
  const out: string[] = [];
  try {
    const r = e.create(schema, { c: 1 });
    out.push(JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
    r.find('/c').setValue(5); out.push('c<-5 ' + JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
    r.find('/a').setValue(0); out.push('a<-0 ' + JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
    r.find('/c').setValue(6); out.push('c<-6 ' + JSON.stringify(r.value) + ' err=' + JSON.stringify(r.error));
  } catch (err) { out.push(String(err).slice(0, 150)); }
  console.log(name + ': ' + out.join(' | '));
}
