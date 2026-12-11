const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const run = (label: string, schema: any, load: any, writes: [string, any][] = []) => {
  try {
    const root = R.create(schema, load);
    const out = [JSON.stringify(root.value)];
    for (const [p, v] of writes) { (p === '' ? root : root.find(p)).setValue(v); out.push(JSON.stringify(root.value)); }
    console.log(label, out.join(' -> '));
  } catch (e) { console.log(label, 'THROW', String(e).slice(0, 300)); }
};
const disc = { type: 'object', properties: { kind: { type: 'string' }, n: { type: 'number' } }, controls: { discriminator: 'kind' },
  oneOf: [ { properties: { kind: { const: 'a' }, x: { type: 'number' } } }, { properties: { kind: { enum: ['b', 'c'] }, y: { type: 'string' } } } ] };
run('disc', disc, { kind: 'a', x: 1, y: 's', n: 2 }, [['/kind', 'b'], ['/kind', 'c'], ['/kind', 'z'], ['/kind', 'a']]);
const ite = { type: 'object', properties: { k: { type: 'number' } }, allOf: [{ if: { properties: { k: { const: 1 } } }, then: { properties: { t: { type: 'number' } } }, else: { properties: { e: { type: 'number' } } } }] };
run('ite', ite, { k: 1, t: 5, e: 6 }, [['/k', 2], ['/k', 1]]);
const ite2 = { type: 'object', properties: { k: { type: 'number' } }, if: { properties: { k: { const: 1 } } }, then: { properties: { t: { type: 'number' } } }, else: { properties: { e: { type: 'number' } } } };
run('ite-root', ite2, { k: 1, t: 5, e: 6 }, [['/k', 2], ['/k', 1]]);
const one = { type: 'object', properties: { s: { type: 'number' } }, oneOf: [ { controls: { active: './s > 0' }, properties: { a: { type: 'number' } } }, { controls: { active: './s > 1' }, properties: { b: { type: 'number' } } } ] };
run('oneOf-both', one, { s: 2, a: 1, b: 2 }, [['/s', 1], ['/s', 0]]);
const any = { type: 'object', properties: { s: { type: 'number' } }, anyOf: [ { controls: { active: './s > 0' }, properties: { a: { type: 'number' } } }, { controls: { active: './s > 1' }, properties: { b: { type: 'number' } } } ] };
run('anyOf-both', any, { s: 2, a: 1, b: 2 }, [['/s', 1], ['/s', 0]]);
const allOfActive = { type: 'object', properties: { s: { type: 'number' } }, allOf: [ { controls: { active: './s > 0' }, properties: { a: { type: 'number' } } } ] };
run('allOf-active', allOfActive, { s: 2, a: 1 }, [['/s', 0], ['/s', 1]]);
