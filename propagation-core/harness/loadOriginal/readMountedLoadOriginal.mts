// Unit XE5: loaded by harness/plugin.mts (new arm) and harness/hook.mjs in place of the product's
// settle/publish/utils/readings/readMountedLoadOriginal.ts, the one reader of a record's load original behind the
// surface's `defaultValue` (readFieldNodeDefaultValue.ts:16, readVirtualDefaultValue.ts:22). It imports the original
// under its absolute path, which both resolvers leave alone; `runtime.loadSnapshot` stays the caller's data.
import type { FieldNodeRecord } from '../../record/index.ts';
import { isEngineBinding } from '../../settle/publish/utils/binding/isEngineBinding.ts';
import { getLoadValue } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/readings/getLoadValue.ts';
import { readLoadSegments } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/readings/readLoadSegments.ts';
import { readMountedLoadOriginal as readProductOriginal } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/readings/readMountedLoadOriginal.ts';

/**
 * Read the load original of a mounted record. A root bound to a contract engine whose root has a reading asks the
 * engine through the record's lifetime (`FormEngine.readOriginal`: the original at the lifetime's current address, so
 * it follows an item when it moves); a record with no live lifetime reads the engine's root original at its address.
 * Any other root, and a bound root before its first committed operation, reads as the product does (the configured
 * snapshot by address).
 * @param node - Mounted or prepared record, with detached reads handled by its caller.
 * @returns The exact original value, including absence.
 */
export function readMountedLoadOriginal<Self extends FieldNodeRecord<Self>>(node: Self): unknown {
  const state = node.runtime.settlementState;
  if (!isEngineBinding<Self>(state) || !state.engine.read(state.engine.rootRef)) return readProductOriginal(node);
  const { engine, binding } = state;
  const ref = binding.refs.get(node);
  if (ref !== undefined && engine.read(ref) !== undefined) return engine.readOriginal(ref);
  return getLoadValue(engine.readOriginal(engine.rootRef), node.path, readLoadSegments(node));
}
