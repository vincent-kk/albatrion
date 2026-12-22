import {
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';

/**
 * Reset a record's subtree to its load originals (MODEL 411). The reset requires a live record and a committed
 * root reading.
 * @param node - The record whose subtree resets.
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(node: Self): void {
  const state = readEngineBinding(node.rootNode);
  const ref = state.binding.refs.get(node);
  if (ref === undefined || !state.engine.read(state.engine.rootRef)) return;
  runEngineOperation(state, node, { kind: OPERATION_KIND_RESET, target: ref }, FieldNodeWriteKind.Load);
}
