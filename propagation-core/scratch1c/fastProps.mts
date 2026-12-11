// Diagnostic: is the root's output object in fast-property mode before the timed operation of a cell?
// Usage (verify package dir): node --allow-natives-syntax --import tsx --import <register> fastProps.mts <scenario> <size>
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { sourceArm } = await import('../core-m1/p5/sourceArm.mts');
const [scenario, sizeText] = process.argv.slice(2);
const engine = sourceArm('arm').engine;
const workload = scenarios[scenario](Number(sizeText));
const root = engine.create(workload.schema, workload.initialValue, workload.context);
const fast = (v: unknown) => (typeof v === 'object' && v !== null ? new Function('o', 'return %HasFastProperties(o)')(v) : 'n/a');
console.log('after create: value fast', fast(root.value));
const run = workload.prepare(root, engine, () => {});
console.log('after prepare: value fast', fast(root.value));
run();
console.log('after run: value fast', fast(root.value));
