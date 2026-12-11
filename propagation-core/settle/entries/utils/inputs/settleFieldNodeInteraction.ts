import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeState } from '../../../../types/state';
import type { NodeStateFlags } from '../../../../types/state';
import { publishInteractionState } from '../../../publish';
import { readEngineBinding } from '../state/readEngineBinding';

/**
 * Store and publish an interaction patch (MODEL 383): the engine stores the Edited and Touched pair of the record's
 * lifetime and the publisher applies the patch with that pair; no patch clears the record's interaction state.
 * @param node - The record.
 * @param patch - The interaction patch.
 */
export function settleFieldNodeInteraction<Self extends FieldNodeRecord<Self>>(node: Self, patch?: NodeStateFlags): void {
  const { engine, binding } = readEngineBinding(node.rootNode);
  const ref = binding.refs.get(node);
  const pair = ref === undefined ? undefined : engine.setInteraction(ref, patch && {
    ...(FieldNodeState.Edited in patch && { isEdited: patch[FieldNodeState.Edited] === true }),
    ...(FieldNodeState.Touched in patch && { isTouched: patch[FieldNodeState.Touched] === true }),
  });
  publishInteractionState(node, pair, patch);
}
