// The reduced cycle cases of cycle-ref.mts and cycle-ref2.mts on the probe and the reference, side by side.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const { probeEngine } = await import(`${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const num = (derived?: string) => ({ type: 'number', ...(derived ? { controls: { derived } } : {}) });
const cases: [string, any, any, [string, unknown][]][] = [
  ['converge2', { s: num(), a: num('../b + ../s'), b: num('../a * 0 + 1'), z: num('../a + 100') }, { s: 1 }, [['/s', 2], ['/a', 50]]],
  ['diverge2', { s: num(), a: num('../b + 1'), b: num('../a + 1'), z: num('../a + 100'), w: num('../s * 2') }, { s: 1 }, [['/s', 2], ['/a', 5], ['/w', 9], ['/s', 3]]],
  ['diverge3', { s: num(), a: num('../c + ../s'), b: num('../a + 1'), c: num('../b - 1'), z: num('../c + 100') }, { s: 1 }, [['/a', 5], ['/s', 0], ['/b', 1]]],
  ['self', { s: num(), a: num('../a + ../s') }, { s: 0 }, [['/s', 0], ['/s', 1], ['/a', 3]]],
  ['blocked', { s: num(), a: num('../b + 1'), b: num('../a + 1'), z: num('../a + ../s') }, { s: 1, a: 0, b: 0 }, [['/a', 5], ['/s', 2], ['/b', 0]]],
];
for (const [name, props, load, writes] of cases) {
  const schema = { type: 'object', properties: props };
  for (const [label, e] of [['probe', probeEngine], ['ref  ', referenceEngine]] as const) {
    const root: any = (e as any).create(schema, load);
    const out = [JSON.stringify(root.value) + (root.error ? ' E' + root.error : '')];
    for (const [path, value] of writes) {
      root.find(path).setValue(value);
      out.push(`${path}=${value} ` + JSON.stringify(root.value) + (root.error ? ' E' + root.error : ''));
    }
    console.log(name, label, out.join(' | '));
  }
}
