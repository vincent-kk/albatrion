// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs memory-c.mts <small> <large> <forms>
// Probe 5b item 4: bytes per field split by owner. Mounts <forms> commit-scenario forms per size on the core arm and
// measures the heap (after forced collections) while keeping only one part of each form alive: the whole tree, the
// probe's settlement state (core form + compiled graph and per-field bundles), the compiled graph alone, the core form
// alone, the product's blueprint alone. Per field = (heap at large - heap at small) / ((large - small) x forms).
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [smallText, largeText, formsText] = process.argv.slice(2);
const engine = sourceArm('core').engine;
const collect = (globalThis as { gc?: () => void }).gc!;
const parts: Record<string, (root: any) => unknown> = {
  whole: (root) => root,
  state: (root) => root.runtime.settlementState,
  compiled: (root) => root.runtime.settlementState.compiled,
  form: (root) => root.runtime.settlementState.form,
  blueprint: (root) => root.runtime.blueprint,
  core: (root) => [root.runtime.settlementState.compiled, root.runtime.settlementState.form],
  bf: (root) => [root.runtime.blueprint, root.runtime.settlementState.form],
  bc: (root) => [root.runtime.blueprint, root.runtime.settlementState.compiled],
  bundles: (root) => root.runtime.settlementState.compiled.bundles,
  graph: (root) => root.runtime.settlementState.compiled.graph,
  schemas: (root) => root.runtime.settlementState.compiled.bundles.map((b: any) => b.effectiveSchema),
  templates: (root) => root.runtime.settlementState.compiled.bundles.map((b: any) => [b.template, b.entry, b.selectedTemplate]),
  bundleOwn: (root) => root.runtime.settlementState.compiled.bundles.map((b: any) => [b.flags, b.flagCells, b.settings, b.types, b.selectedDeclarationIds]),
  engine: (root) => [root.runtime.blueprint, root.runtime.settlementState.compiled, root.runtime.settlementState.form],
};
const heapWith = (size: number, pick: (root: any) => unknown) => {
  const workload = scenarios.commit(size);
  let keep: unknown[] = [];
  for (let i = 0; i < Number(formsText); i++) keep.push(pick(engine.create(workload.schema, workload.initialValue, workload.context)));
  collect(); collect();
  const used = process.memoryUsage().heapUsed;
  keep = [];
  collect(); collect();
  const base = process.memoryUsage().heapUsed;
  return used - base;
};
const small = Number(smallText), large = Number(largeText), forms = Number(formsText);
// One warm-up so code and caches are allocated before the first measurement.
heapWith(small, parts.whole);
const only = process.argv[5]?.split(',');
for (const [name, pick] of Object.entries(parts)) {
  if (only && !only.includes(name)) continue;
  const samples: number[] = [];
  for (let r = 0; r < 3; r++) samples.push((heapWith(large, pick) - heapWith(small, pick)) / ((large - small) * forms));
  samples.sort((a, b) => a - b);
  console.log(`memory-c ${name}\t${small}->${large}\tbytesPerField median=${samples[1].toFixed(0)}\tsamples=${samples.map((s) => s.toFixed(0)).join('/')}`);
}
