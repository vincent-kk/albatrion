import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeState } from '../../../../../../foundations/types/state';
import type { NodeStateFlags } from '../../../../../../foundations/types/state';
import { publishInteractionState } from '../../../reflect';
import { readEngineBinding } from '../state/readEngineBinding';

/**
 * Store and publish an interaction patch (MODEL 383): the engine stores the Edited and Touched pair of the record's
 * lifetime and the publisher applies the patch with that pair; no patch clears the record's interaction state. A flag
 * the patch holds follows its truthiness, and an absent, undefined or null flag keeps the stored one (product
 * commitInteractionPatch.ts:22-23, `patch[flag] ?? previous`).
 * @param node - The record.
 * @param patch - The interaction patch.
 */
export function settleFieldNodeInteraction<Self extends FieldNodeRecord<Self>>(node: Self, patch?: NodeStateFlags): void {
  const { engine, binding } = readEngineBinding(node.rootNode);
  const ref = binding.refs.get(node);
  const pair = ref === undefined ? undefined : engine.setInteraction(ref, patch && {
    ...(patch[FieldNodeState.Edited] != null && { isEdited: Boolean(patch[FieldNodeState.Edited]) }),
    ...(patch[FieldNodeState.Touched] != null && { isTouched: Boolean(patch[FieldNodeState.Touched]) }),
  });
  publishInteractionState(node, pair, patch);
}
