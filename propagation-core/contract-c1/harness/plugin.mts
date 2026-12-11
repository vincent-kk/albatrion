// Resolver plugin: an import that resolves to one of the wrapped engine modules resolves to the harness wrapper
// instead, except when the importer is the wrapper itself (it imports the original by absolute path).
import type { Plugin } from 'vite';

const HERE = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/contract-c1/harness';
const WRAPPED: [string, string][] = [
  ['/src/core/engine/settle/solve/utils/view/collectSolvedView.ts', `${HERE}/collectSolvedView.mts`],
  ['/src/core/engine/blueprint/blueprint.ts', `${HERE}/blueprint.mts`],
];

export function observeEngine(): Plugin {
  return {
    name: 'contract-c1-observe',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer) return null;
      const clean = importer.split('?')[0];
      if (WRAPPED.some(([, wrapper]) => wrapper === clean)) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const id = resolved.id.split('?')[0];
      const hit = WRAPPED.find(([suffix]) => id.endsWith(suffix));
      return hit ? hit[1] : null;
    },
  };
}
