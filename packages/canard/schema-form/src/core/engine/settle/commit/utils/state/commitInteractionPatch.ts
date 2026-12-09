import { FieldNodeState } from '../../../../types/state';
import type { NodeStateFlags } from '../../../../types/state';
import type { InstanceId } from '../../../types/address';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { SettlementState } from '../../../types/settlementState';
import { EMPTY_FIELD_MEMORY } from '../../../utils/modelState/emptyFieldMemory';

/**
 * Store the interaction flags for the addressed lifetime without running Solve.
 * @param state - Mounted state whose memory belongs to commit.
 * @param instance - Current bound lifetime.
 * @param patch - Requested flags, or absence for a full clear.
 * @returns The selected flags, or absence if the lifetime is no longer live.
 */
export function commitInteractionPatch(
  state: SettlementState,
  instance: InstanceId,
  patch?: NodeStateFlags,
): FieldMemory | undefined {
  if (!state.baseline.fields.has(instance)) return;
  const previous = state.memory.get(instance) ?? EMPTY_FIELD_MEMORY;
  const isEdited = patch === undefined ? false : (patch[FieldNodeState.Edited] ?? previous.isEdited);
  const isTouched = patch === undefined ? false : (patch[FieldNodeState.Touched] ?? previous.isTouched);
  if (previous.isEdited === isEdited && previous.isTouched === isTouched) return previous;
  const next = { ...previous, isEdited, isTouched };
  state.memory.set(instance, next);
  return next;
}
