// Q1 reduced case: after an operation whose first Solve exhausted a loop, a write equal to a member's diagnostic
// reading. Schema { s, a: derived '../b + 1', b: derived '../a + 1' }; load { s: 1 }; write a = 5 (exhausts:
// a = 131, b = 132 published, a's source 5); then write a = 131; then write s = 1 (equal to s's reading).
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { probeEngine } = await import(`${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const rebuilt = (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
const earlier = (await loadArm({ name: 'earlier', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs' })).engine;
const num = (derived?: string) => ({ type: 'number', ...(derived ? { controls: { derived } } : {}) });
const schema = { type: 'object', properties: { s: num(), a: num('../b + 1'), b: num('../a + 1') } };
for (const [name, e] of [['probe', probeEngine], ['reference', referenceEngine], ['rebuilt', rebuilt], ['earlier', earlier]] as const) {
  try {
    const root: any = (e as any).create(schema, { s: 1 });
    const out: string[] = [];
    for (const [p, v] of [['/a', 5], ['/a', 131], ['/s', 1]] as const) {
      root.find(p).setValue(v);
      out.push(`${p}=${v} ${JSON.stringify(root.value)} error=${JSON.stringify(root.error ?? null)}`);
    }
    console.log(name, out.join(' | '));
  } catch (err) {
    console.log(name, 'threw', String(err).slice(0, 200));
  }
}
