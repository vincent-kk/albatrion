import { patchFieldNodeInteractionState, recordFieldNodeRevealBaseline } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeState } from '../../../../types/state';
import type { NodeStateFlags } from '../../../../types/state';
import type { FieldMemory } from '../../../types/fieldMemory';

/**
 * Display committed flags and the public patch's other presentation flags.
 * @param node - Current public record receiving interaction readings.
 * @param memory - Flags selected by commit for this lifetime.
 * @param patch - Public patch, or absence to clear all display flags.
 */
export function publishInteractionPatch<Self extends FieldNodeRecord<Self>>(
  node: Self,
  memory: FieldMemory | undefined,
  patch?: NodeStateFlags,
): void {
  if (patch) {
    patchFieldNodeInteractionState(node, {
      ...patch,
      ...(memory && FieldNodeState.Edited in patch && { [FieldNodeState.Edited]: memory.isEdited }),
      ...(memory && FieldNodeState.Touched in patch && { [FieldNodeState.Touched]: memory.isTouched }),
    });
    return;
  }
  node.__interactionEpoch__ += 1;
  if (Object.keys(node.__state__).length) {
    recordFieldNodeRevealBaseline(node);
    node.__state__ = {};
  }
}
