// Usage (from the verify package dir): node --expose-gc --import tsx [--import p5/register.mjs] memory-f.mts <label> [earlierBundle]
// Check F (reported only): bench/alternating/utils/measureMemory.ts on the source arm (core entries with the hook,
// the product's own engine without) and optionally the earlier bundle: bytes per field from 64 to 256 and 256 to 1,024.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { measureMemory } = await import(`${H}/bench/alternating/utils/measureMemory.ts`);
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const collect = (globalThis as { gc?: () => void }).gc!;
const [label, earlier] = process.argv.slice(2);
const arm = earlier ? await loadArm({ name: 'earlier', path: earlier }) : sourceArm(label);
for (const [small, large] of [[64, 256], [256, 1024]]) {
  const r = await measureMemory(arm, small, large, 5, collect);
  console.log(`${label}\t${small}->${large}\tbytesPerField median=${JSON.stringify(r.bytesPerField)}\tsamples=${r.samples.map((x: number) => x.toFixed(0)).join('/')}`);
}
