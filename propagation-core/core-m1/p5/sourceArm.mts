// The product source as a harness arm: the same public calls the bundle arms time (buildFieldNodeTree, mountFieldNode,
// setContext through bench/alternating/utils/adaptCurrentBundle). With p5/register.mjs loaded, settle/entries is the
// probe's (the core); without it, the product's own engine (the rebuilt engine at 3b280e2a9).
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { buildFieldNodeTree } = await import(`${H}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${H}/src/core/surface/utils/binding/mountFieldNode.ts`);
const { setContext } = await import(`${H}/src/core/surface/runtime/setContext.ts`);
const { adaptCurrentBundle } = await import(`${H}/bench/alternating/utils/adaptCurrentBundle.ts`);
export const sourceArm = (name: string) => ({
  name,
  path: `${H}/src (settle/entries: ${(globalThis as any).__p5counters ? 'probe 5 core' : 'product'})`,
  sha256: 'source',
  engine: adaptCurrentBundle({ buildFieldNodeTree, mountFieldNode, setContext }, 0),
});
