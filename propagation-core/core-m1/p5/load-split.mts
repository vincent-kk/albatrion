// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs load-split.mts <sizes> <ops>
// Probe 5c item 2: one load-defaults split into phases on the core arm, timed as measureSample.ts times it (gc before
// each load). The public create is buildFieldNodeTree (= blueprint + fieldNodeFactory) then mountFieldNode, as
// bench/alternating/utils/adaptCurrentBundle.ts calls them; the mount's inner phases come from entries.mts's
// accumulators (globalThis.__p5t): graph compile, core defaults (Form), record construction, publication, misfit
// lamps, events (stagePublication), and the rest of the mount (write chain and delivery flush) by difference.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { blueprint } = await import(`${H}/src/core/engine/blueprint/index.ts`);
const { fieldNodeFactory } = await import(`${H}/src/core/surface/utils/fieldNodeFactory.ts`);
const { mountFieldNode } = await import(`${H}/src/core/surface/utils/binding/mountFieldNode.ts`);
const [sizesText, opsText] = process.argv.slice(2);
const collect = (globalThis as any).gc;
const T: Record<string, number> = ((globalThis as any).__p5t = {});
for (const size of sizesText.split(',').map(Number)) {
  const { schema, initialValue } = scenarios['load-defaults'](size);
  const load = (acc: Record<string, number>) => {
    const a = performance.now();
    const bp = blueprint(schema, { jsonSchema: schema, defaultValue: initialValue, validationMode: 0 });
    const b = performance.now();
    const root = fieldNodeFactory(bp, { diagnostics: { status: 'stable' }, loadSnapshot: initialValue, context: undefined, validationMode: 0 } as any, undefined);
    const c = performance.now();
    mountFieldNode(root);
    const d = performance.now();
    acc.blueprint = (acc.blueprint ?? 0) + b - a;
    acc.nodeFactory = (acc.nodeFactory ?? 0) + c - b;
    acc.mount = (acc.mount ?? 0) + d - c;
  };
  for (let i = 0; i < 5; i++) load({});
  for (const k of Object.keys(T)) delete T[k];
  const acc: Record<string, number> = {};
  const ops = Number(opsText);
  for (let i = 0; i < ops; i++) { collect(); load(acc); }
  const ms = (v: number) => +(v / ops).toFixed(3);
  const inner = Object.values(T).reduce((s, v) => s + v, 0);
  console.log(JSON.stringify({ size, totalMs: ms(acc.blueprint + acc.nodeFactory + acc.mount), blueprint: ms(acc.blueprint), nodeFactory: ms(acc.nodeFactory), mount: ms(acc.mount),
    ...Object.fromEntries(Object.entries(T).map(([k, v]) => [k, ms(v)])), mountRest: ms(acc.mount - inner) }));
}
