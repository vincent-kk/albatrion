import { isDeepStrictEqual } from 'node:util';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { costScenarios } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/costScenarios.mts');
const { probeEngine } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts');
const earlier = (await loadArm({ name: 'earlier', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs' })).engine;
for (const name of ['active-toggle', 'branch-switch']) {
  const w = costScenarios[name](64);
  const roots = [probeEngine, earlier].map((e: any) => e.create(w.schema, w.initialValue, w.context));
  if (earlier.settle) await earlier.settle();
  let deliveries = [0, 0];
  const runs = roots.map((r, i) => w.prepare(r, null, () => deliveries[i]++));
  const out: string[] = [];
  for (let k = 0; k < 4; k++) {
    const same = isDeepStrictEqual(roots[0].value, roots[1].value);
    out.push(`${k}:${same ? 'same' : 'DIFF ' + JSON.stringify(roots[0].value.host ?? roots[0].value.gated) + ' vs ' + JSON.stringify(roots[1].value.host ?? roots[1].value.gated)}`);
    runs.forEach((run) => run());
    if (earlier.settle) await earlier.settle();
  }
  console.log(name, out.join(' | '), 'deliveries', deliveries.join('/'));
}
