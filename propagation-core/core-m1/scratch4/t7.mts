const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const { probeEngine: P } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch4/engine-v.ts');
const schema = { type: 'object', properties: {
  left: { type: 'string' }, right: { type: 'number', controls: { active: '../on === true' } }, on: { type: 'boolean' },
  formula: { type: 'string', controls: { derived: '../pair === undefined ? "absent" : "present"' } } },
  options: { virtual: { pair: { fields: ['left', 'right'] } } } };
for (const [name, E] of [['ref', R], ['probe', P]] as any[]) {
  try {
    const root = E.create(schema, { left: 'L', on: true, right: 3 });
    const out = [JSON.stringify(root.value) + ' pair=' + JSON.stringify(root.find('/pair')?.value)];
    for (const v of [['a', 5], undefined, ['b'], 'x', ['c', 7]]) {
      root.find('/pair').setValue(v);
      out.push(JSON.stringify(root.value) + ' pair=' + JSON.stringify(root.find('/pair')?.value));
    }
    root.find('/on').setValue(false);
    out.push(JSON.stringify(root.value) + ' pair=' + JSON.stringify(root.find('/pair')?.value));
    root.find('/pair').setValue(['d', 9]);
    root.find('/on').setValue(true);
    out.push(JSON.stringify(root.value) + ' pair=' + JSON.stringify(root.find('/pair')?.value));
    console.log(name, out.join('\n   '));
  } catch (e) { console.log(name, 'THROW', String(e).slice(0, 300)); }
}
