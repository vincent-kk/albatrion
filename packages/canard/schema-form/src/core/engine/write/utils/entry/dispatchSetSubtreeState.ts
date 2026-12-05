import { visitFieldNodes } from '../../../navigation';
import {
  advanceFieldNodeRevealSequence,
  queueNonSettleEvent,
} from '../../../record';
import {
  FieldNodeEventType,
  accumulateGlobalStateDeltas,
  publishGlobalStateDeltas,
} from '../../../record';
import type { FieldNodeRecord } from '../../../record';
import { assertFieldNodeWritable, settleFieldNodeInteraction } from '../../../settle';
import type { NodeStateFlags } from '../../../types/state';
import { scheduleFieldNodeRevealDrop } from '../../../validation';
import { closeNonSettleEntry } from '../chain/closeNonSettleEntry';
import { refuseListenerFeedback } from '../chain/refuseListenerFeedback';
import { assertNotInDelivery } from '../report/assertNotInDelivery';

/**
 * Patch interaction flags on every live occurrence in a subtree.
 * @param node - Root of the affected subtree
 * @param state - Own-key flags applied to each occurrence
 * @returns Nothing; one wave follows the whole traversal outside an entry
 */
export const dispatchSetSubtreeState = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  state: NodeStateFlags,
): void => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path)) return;
  assertFieldNodeWritable(node);
  if (node.isDetached) return;
  const runtime = node.rootNode.runtime;
  assertNotInDelivery(runtime);
  if (refuseListenerFeedback(runtime)) return;
  advanceFieldNodeRevealSequence(node);
  const deltas = new Map<string, number>();
  visitFieldNodes(node, (current) => {
    if (current.isDetached) return false;
    const previous = current.__state__;
    settleFieldNodeInteraction(current, state);
    if (previous !== current.__state__) {
      // The open batch edge counts a settled state change from its first state.
      if (!(current.__deliveryChanges__ & FieldNodeEventType.UpdateState))
        accumulateGlobalStateDeltas(deltas, previous, current.__state__, state);
      runtime.hasStateChanged = true;
      queueNonSettleEvent(
        current,
        FieldNodeEventType.UpdateState,
        current.__state__,
      );
    }
    return true;
  });
  publishGlobalStateDeltas(node.rootNode, deltas);
  try {
    closeNonSettleEntry(node);
  } finally {
    if (!runtime.entryDepth) scheduleFieldNodeRevealDrop(node);
  }
};
