// Reduced cycle cases on the reference interpreter: root output and budget error after load and after writes.
const R = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference';
const { step } = await import(`${R}/step.ts`);
const num = (derived?: string) => ({ type: 'number', ...(derived ? { controls: { derived } } : {}) });
const cases: [string, any, any, [string, unknown][]][] = [
  ['converge2', { s: num(), a: num('../b + ../s'), b: num('../a * 0 + 1'), z: num('../a + 100') }, { s: 1 }, [['/s', 2], ['/a', 50]]],
  ['diverge2', { s: num(), a: num('../b + 1'), b: num('../a + 1'), z: num('../a + 100'), w: num('../s * 2') }, { s: 1 }, [['/s', 2], ['/a', 5], ['/w', 9], ['/s', 3]]],
  ['diverge3', { s: num(), a: num('../c + ../s'), b: num('../a + 1'), c: num('../b - 1'), z: num('../c + 100') }, { s: 1 }, [['/a', 5], ['/s', 0], ['/b', 1]]],
  ['self', { s: num(), a: num('../a + ../s') }, { s: 0 }, [['/s', 0], ['/s', 1]]],
];
for (const [name, props, load, writes] of cases) {
  const schema = { type: 'object', properties: props };
  let r = step(schema, undefined, { kind: 'load', value: load });
  const show = (label: string) => console.log(name, label, JSON.stringify(r.readings.get('')?.output), r.error ? JSON.stringify({ kind: r.error.kind, members: r.error.members.map((m: any) => m.path) }) : '');
  show('load');
  for (const [path, value] of writes) {
    r = step(schema, r.state, { path, value });
    show(`${path}=${value}`);
  }
}
