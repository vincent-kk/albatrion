// Unit H2: loaded by harness/plugin.mts in place of the copy's settle/entries/utils/state/attachEngineBinding.ts (new arm);
// it imports the original under its absolute path, which the plugin leaves alone. Every attached engine is followed
// (harness/follow/engineObservers.mts); the binding is the original's.
import type { FieldNodeRecord } from '../../record/index.ts';
import { attachEngineBinding as attachOriginal } from '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/settle/entries/utils/state/attachEngineBinding.ts';
import type { EngineBinding } from '../../settle/entries/types/engineBinding.ts';
import { followEngine } from './engineObservers.mts';

/**
 * Attach the root's engine as the original does, then follow its operations.
 * @param root - The root record.
 * @param value - The engine's initial data.
 * @returns The original's binding.
 * @throws Error naming the first unsupported feature, from the original
 */
export function attachEngineBinding<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown): EngineBinding<Self> {
  const state = attachOriginal(root, value);
  followEngine(state.engine);
  return state;
}
