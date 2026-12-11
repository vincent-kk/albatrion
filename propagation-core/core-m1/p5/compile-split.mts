// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs compile-split.mts <sizes> <reps>
// Probe 5c item 2a: compileBlueprint split by its own phases on fresh Blueprints (built outside the timing).
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { blueprint } = await import(`${H}/src/core/engine/blueprint/index.ts`);
const { compileBlueprint } = await import('./compileBlueprint.mts');
const [sizesText, repsText] = process.argv.slice(2);
for (const size of sizesText.split(',').map(Number)) {
  const { schema } = scenarios['load-defaults'](size);
  const T: Record<string, number> = ((globalThis as any).__p5c = {});
  const reps = Number(repsText);
  for (let w = 0; w < 3; w++) compileBlueprint(blueprint(schema, {}));
  for (const k of Object.keys(T)) delete T[k];
  for (let i = 0; i < reps; i++) { const bp = blueprint(schema, {}); (globalThis as any).gc(); compileBlueprint(bp); }
  console.log(JSON.stringify({ size, ...Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +(v / reps).toFixed(3)])) }));
}
