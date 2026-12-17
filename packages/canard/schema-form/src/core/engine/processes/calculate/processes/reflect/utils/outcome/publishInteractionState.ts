import { patchFieldNodeInteractionState, recordFieldNodeRevealBaseline } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeState } from '../../../../../../foundations/types/state';
import type { NodeStateFlags } from '../../../../../../foundations/types/state';
import type { InteractionPair } from '../../../../structures/contract/types/formEngine';

/**
 * Publish an interaction call on its record (`FormEngine.setInteraction`, MODEL.md:383): a patch updates the record's interaction
 * state, Edited and Touched taking the pair the engine stored; no patch clears the state and advances the interaction
 * epoch, recording the reveal baseline first when the state held anything.
 * @param node - The record the call addressed.
 * @param pair - The pair `setInteraction` returned for the record's lifetime, undefined when the record has none.
 * @param patch - The call's patch.
 */
export function publishInteractionState<Self extends FieldNodeRecord<Self>>(node: Self, pair: InteractionPair | undefined, patch?: NodeStateFlags): void {
  if (patch) {
    patchFieldNodeInteractionState(node, {
      ...patch,
      ...(pair && FieldNodeState.Edited in patch && { [FieldNodeState.Edited]: pair.isEdited }),
      ...(pair && FieldNodeState.Touched in patch && { [FieldNodeState.Touched]: pair.isTouched }),
    });
    return;
  }
  node.__interactionEpoch__ += 1;
  if (!Object.keys(node.__state__).length) return;
  recordFieldNodeRevealBaseline(node);
  node.__state__ = {};
}
