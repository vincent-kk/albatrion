import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';

/**
 * Reset a record's subtree to its load originals (MODEL 411); a held record whose lifetime ended does nothing.
 * @param node - The record whose subtree resets.
 * @param _option - The call's write option bits (a reset states no automatic-write choice).
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(node: Self, _option: unknown): void {
  const state = readEngineBinding(node.rootNode);
  const ref = state.binding.refs.get(node);
  if (ref === undefined) return;
  runEngineOperation(state, node, { kind: 'reset', target: ref }, FieldNodeWriteKind.Load);
}
