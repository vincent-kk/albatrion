import { fileURLToPath as localPath } from 'node:url';
// Item 3 reduced case: a source written at an address while no instance is live there, after another node type held it.
const P = localPath(new URL('../..', import.meta.url));
const engine = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
const { predicate, provider } = await import(`${P}/fixtures/conditions/predicate.mts`);
engine.setConditionPredicate(predicate);
referenceEngine.useSwitches({ conditionProvider: provider });
const schema = { type: 'object', properties: {
  on: { type: 'number' },
  h: { type: 'object', controls: { active: '../on === 1' }, properties: { sel: { type: 'number' } },
    if: { properties: { sel: { const: 0 } } },
    then: { properties: { shared: { type: 'number' } } },
    else: { properties: { shared: { type: 'object', properties: { x: { type: 'string' } } } } } },
} };
for (const [name, e] of [['probe', engine.probeEngine], ['reference', referenceEngine]] as const) {
  const r = e.create(schema, { on: 1, h: { sel: 0, shared: 5 } });
  const out = [JSON.stringify(r.value)];
  r.find('/on').setValue(0); out.push(JSON.stringify(r.value));
  r.setValue({ on: 0, h: { sel: 1, shared: { x: 'a' } } }); out.push(JSON.stringify(r.value));
  r.find('/on').setValue(1); out.push(JSON.stringify(r.value));
  console.log(name + '\n' + out.join('\n'));
}
