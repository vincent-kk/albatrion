// Usage (from the verify schema-form package dir): node --import tsx sanity.mts
// Shows that the scenario comparisons are not vacuous: the observed values move in both engines.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { probeEngine } = await import(`${P}/engine.ts`);
const rebuilt = (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
for (const [name, engine] of [['probe', probeEngine], ['rebuilt', rebuilt]] as const) {
  const c = scenarios['context-change'](4);
  const root = engine.create(c.schema, c.initialValue, c.context);
  let calls = 0;
  root.find('/reader').subscribe(() => calls++);
  const before = root.find('/reader').isVisible;
  c.prepare(root, engine, () => {})();
  console.log(name, 'context-change isVisible', before, '->', root.find('/reader').isVisible, 'reader listener calls', calls);
  const d = scenarios['load-defaults'](3);
  console.log(name, 'load-defaults root', JSON.stringify(engine.create(d.schema, d.initialValue).value));
  const a = scenarios['array-front-insert'](2);
  const r2 = engine.create(a.schema, a.initialValue);
  const second = r2.find('/list/0');
  a.prepare(r2, engine, () => {})();
  console.log(name, 'array-front-insert list', JSON.stringify(r2.find('/list').value), 'old item 0 is now /list/1:', r2.find('/list/1') === second);
}
