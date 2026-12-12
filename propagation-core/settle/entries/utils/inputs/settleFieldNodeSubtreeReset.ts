import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Reset a record's subtree to its load originals (MODEL 411); a held record whose lifetime ended does nothing. Before
 * the form's first operation nothing is committed, so the reset does nothing and the engine is not called (product
 * `settle/operation/utils/inputs/prepareOperation.ts:107-111`: a target with no field in the committed baseline
 * plans nothing); the entry reads that fact as the root having no reading (contract `rootRef`: no reading while the root is not live).
 * @param node - The record whose subtree resets.
 * @param option - The call's write option bits; its automatic-write override, else the form default, holds the
 * reset's automatic writes (`isAutomaticOff`).
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(node: Self, option: unknown): void {
  const state = readEngineBinding(node.rootNode);
  const ref = state.binding.refs.get(node);
  if (ref === undefined || !state.engine.read(state.engine.rootRef)) return;
  runEngineOperation(state, node, { kind: 'reset', target: ref }, FieldNodeWriteKind.Load, isAutomaticOff(option, node.rootNode));
}
