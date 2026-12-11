// Is a virtual group's node live in the reference when its active does not hold? (item 5 reduced case)
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const { probeEngine } = await import(`${P}/engine.ts`);
const schema = { type: 'object', properties: { on: { type: 'boolean' }, a: { type: 'string' }, b: { type: 'string' } },
  options: { virtual: { group: { fields: ['a', 'b'], controls: { active: '../on === true', default: ['x', 'y'] } } } } };
for (const on of [true, false]) for (const e of [probeEngine, referenceEngine]) {
  const r = e.create(schema, { on });
  const g = r.find('/group');
  console.log(on, e === probeEngine ? 'probe' : 'ref  ', g ? JSON.stringify(g.value) : 'absent', JSON.stringify(r.value));
}
