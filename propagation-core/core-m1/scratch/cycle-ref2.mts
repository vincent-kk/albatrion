// Reduced case for the stop question "what does a component downstream of an exhausted loop publish?".
// Schema { s, a: derived '../b + 1', b: derived '../a + 1', z: derived '../a + ../s' }; load {s:1, a:0, b:0}
// (load protection holds a and b), then write a = 5 (the loop diverges), then write s = 2.
const R = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference';
const { step } = await import(`${R}/step.ts`);
const num = (derived?: string) => ({ type: 'number', ...(derived ? { controls: { derived } } : {}) });
const schema = { type: 'object', properties: { s: num(), a: num('../b + 1'), b: num('../a + 1'), z: num('../a + ../s') } };
let r = step(schema, undefined, { kind: 'load', value: { s: 1, a: 0, b: 0 } });
const show = (label: string) => console.log(label, JSON.stringify(r.readings.get('')?.output), r.error ? JSON.stringify(r.error.members.map((m: any) => m.path)) : '');
show('load');
for (const [path, value] of [['/a', 5], ['/s', 2], ['/b', 0]] as const) { r = step(schema, r.state, { path, value }); show(`${path}=${value}`); }
