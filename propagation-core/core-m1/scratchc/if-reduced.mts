// Reduced cases for item 3 (gate loops and if/then/else) on the probe and the reference.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const E = await import(process.argv[2] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const { predicate, provider } = await import(`${P}/scratchc/predicate.mts`);
E.setConditionPredicate(predicate);
referenceEngine.useSwitches({ conditionProvider: provider });
const cases: [string, any, any, [string, unknown][]][] = [
  ['predicateForm', { type: 'object', properties: { input: { type: 'number' } }, if: { required: ['input'], properties: { input: { minimum: 5 } } },
    then: { properties: { result: { type: 'string', default: 'large' } } }, else: { properties: { result: { type: 'string', default: 'small' } } } },
    { input: 7 }, [['/input', 3], ['/input', 9]]],
  ['gate loop', { type: 'object', properties: { a: { type: 'number', controls: { active: '../b !== 1' } }, b: { type: 'number', controls: { derived: '../a === undefined ? 1 : 2' } }, s: { type: 'number' } } },
    { a: 5 }, [['/s', 1]]],
  ['if loop', { type: 'object', properties: { k: { type: 'number', controls: { derived: '../y === undefined ? 1 : 2' } } }, if: { properties: { k: { const: 1 } } },
    then: { properties: { y: { type: 'number', default: 3 } } } }, {}, []],
  ['if shared', { type: 'object', properties: { top: { type: 'object', properties: { sel: { type: 'number' } },
    if: { required: ['sel'], properties: { sel: { const: 0 } } }, then: { properties: { a: { type: 'number' } } },
    else: { properties: { h6: { type: 'object', properties: { sel: { type: 'number' } }, if: { required: ['sel'], properties: { sel: { const: 0 } } },
      then: { properties: { shared: { type: 'number' } } }, else: { properties: { shared: { type: 'object', properties: { x: { type: 'string' } } } } } } } } } } },
    { top: { sel: 1, h6: { sel: 1, shared: { x: 'true' } } } }, [['/top/sel', 0], ['/top', { h6: { sel: 3 } }]]],
  ['if shared, no then twin', { type: 'object', properties: { top: { type: 'object', properties: { sel: { type: 'number' } },
    if: { required: ['sel'], properties: { sel: { const: 0 } } }, then: { properties: { a: { type: 'number' } } },
    else: { properties: { h6: { type: 'object', properties: { sel: { type: 'number' } }, if: { required: ['sel'], properties: { sel: { const: 0 } } },
      else: { properties: { shared: { type: 'object', properties: { x: { type: 'string' } } } } } } } } } } },
    { top: { sel: 1, h6: { sel: 1, shared: { x: 'true' } } } }, [['/top/sel', 0], ['/top', { h6: { sel: 3 } }]]],
  ['group default on', { type: 'object', properties: { on: { type: 'boolean' }, a: { type: 'string', default: 'own' }, b: { type: 'string', default: 'own' }, c: { type: 'string', default: 'own' } },
    options: { virtual: { group: { fields: ['a', 'b', 'c'], controls: { active: '../on === true', default: ['group', undefined, 'group'] } } } } }, { on: true }, [['/on', false]]],
  ['group default off', { type: 'object', properties: { on: { type: 'boolean' }, a: { type: 'string', default: 'own' }, b: { type: 'string', default: 'own' }, c: { type: 'string', default: 'own' } },
    options: { virtual: { group: { fields: ['a', 'b', 'c'], controls: { active: '../on === true', default: ['group', undefined, 'group'] } } } } }, { on: false }, [['/on', true]]],
  ['extras', { type: 'object', properties: { o: { type: 'object', properties: { x: { type: 'number' } } }, bare: { type: 'object' } } },
    { o: { x: 1, extra: 2, e2: '' }, bare: { a: 1, b: { c: 2 } } }, [['/o/x', 3], ['/o', { x: 4, more: [] }], ['/bare', { z: 1 }], ['', { o: { x: 5 } }]]],
];
for (const [name, schema, load, writes] of cases) {
  const out: string[] = [];
  for (const e of [E.probeEngine, referenceEngine]) {
    try {
      const r = e.create(schema, load);
      const seq = [JSON.stringify(r.value) + (r.error ? ' err' + JSON.stringify(r.error) : '')];
      for (const [p, v] of writes) { r.find(p).setValue(v); seq.push(JSON.stringify(r.value) + (r.error ? ' err' + JSON.stringify(r.error) : '')); }
      out.push(seq.join(' -> '));
    } catch (error) { out.push('THROW ' + String(error).slice(0, 120)); }
  }
  console.log(name, '\n probe', out[0], '\n ref  ', out[1]);
}
