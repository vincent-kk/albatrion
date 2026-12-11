// Usage (from the verify package dir): node --import tsx --import p5/register.mjs counters-c.mts <scenario> <sizes>
// Check C: per timed operation, the probe counters (cells evaluated, records written, events queued, readings
// assembled) and, independently from the public nodes, the records whose public fields changed (a harness-side scan
// before and after, outside the counters): records written must equal changed + entered + exited.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const counters = (globalThis as any).__p5counters;
if (!counters) throw new Error('run with p5/register.mjs');
const [scenario, sizesText] = process.argv.slice(2);
const fields = ['value', 'outputValue', 'source', 'extras', 'isVisible', 'isReadOnly', 'isDisabled', 'isRequired', 'isMisfit', 'jsonSchema', 'isActive', 'children'];
const scan = (root: any) => {
  const out = new Map<any, unknown[]>();
  const walk = (n: any) => { out.set(n, fields.map((f) => n[f])); for (const c of n.children ?? []) walk(c); };
  walk(root);
  return out;
};
const arm = sourceArm('core');
let rootSeen: any;
const engine = { ...arm.engine, create(...args: any[]) { rootSeen = (arm.engine.create as any)(...args); return rootSeen; } };
for (const size of sizesText.split(',').map(Number)) {
  const workload = scenarios[scenario](size);
  if (!workload.prepare) {
    for (const k of Object.keys(counters)) counters[k] = 0;
    engine.create(workload.schema, workload.initialValue, workload.context);
    console.log(`${scenario}\t${size}\tcells=${counters.cells}\trecords=${counters.records}\tevents=${counters.events}\treadings=${counters.readings}\t(mount: every record enters)`);
    continue;
  }
  const run = workload.prepare(engine.create(workload.schema, workload.initialValue, workload.context), engine, () => {});
  const before = scan(rootSeen);
  for (const k of Object.keys(counters)) counters[k] = 0;
  run();
  const snapshot = { ...counters };
  const after = scan(rootSeen);
  let changed = 0, entered = 0, exited = 0;
  for (const [n, v] of after) { const b = before.get(n); if (!b) entered++; else if (v.some((x, i) => x !== b[i])) changed++; }
  for (const n of before.keys()) if (!after.has(n)) exited++;
  const ok = snapshot.records === changed + entered + exited;
  console.log(`${scenario}\t${size}\tcells=${snapshot.cells}\trecords=${snapshot.records}\tevents=${snapshot.events}\treadings=${snapshot.readings}\tchanged+entered+exited=${changed}+${entered}+${exited}\t${ok ? 'EQUAL' : 'NOT EQUAL'}`);
}
