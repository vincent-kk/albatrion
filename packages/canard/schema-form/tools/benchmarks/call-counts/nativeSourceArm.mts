import { packageRoot } from './packageRoot.mjs';

const { buildFieldNodeTree } = await import(packageRoot + '/src/core/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(packageRoot + '/src/core/surface/utils/binding/mountFieldNode.ts');
const { setContext } = await import(packageRoot + '/src/core/surface/runtime/setContext.ts');
const { adaptCurrentBundle } = await import(packageRoot + '/benchmarks/alternating/utils/adaptCurrentBundle.ts');

/** Open the same public source entry used by the package. */
export function nativeSourceArm(name: string) {
  return {
    name,
    path: packageRoot + '/src',
    sha256: 'source',
    engine: adaptCurrentBundle({ buildFieldNodeTree, mountFieldNode, setContext }, 0),
  };
}
