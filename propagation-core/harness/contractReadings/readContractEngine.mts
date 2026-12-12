// Unit H3: the new engine serving a root, read from the root's settlement state as the copy's entries attach it
// (settle/entries/types/engineBinding.ts: `{ engine, binding }`); a product root's state has no `engine`.
import { readFieldNodeRuntime } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/__tests__/helpers/readFieldNodeRuntime.ts';
import type { FieldNode } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/surface/index.ts';
import type { FormEngine } from '../../settle/types/engineContract/formEngine.ts';

/**
 * Read the contract engine of the root of a field.
 * @param node - A field of a mounted form.
 * @returns The engine when the root is on the new engine; undefined for a product root or an unmounted root
 */
export function readContractEngine(node: FieldNode): FormEngine | undefined {
  const state = readFieldNodeRuntime(node).settlementState;
  if (!state || !('engine' in state)) return undefined;
  const engine = state.engine;
  return isFormEngine(engine) ? engine : undefined;
}

/**
 * Tell a contract engine from other values by the members this harness calls.
 * @param value - The `engine` member of a settlement state.
 * @returns Whether it has `operate`, `read` and `rootRef`
 */
function isFormEngine(value: unknown): value is FormEngine {
  return typeof value === 'object' && value !== null && 'operate' in value && 'read' in value && 'rootRef' in value && typeof value.read === 'function';
}
