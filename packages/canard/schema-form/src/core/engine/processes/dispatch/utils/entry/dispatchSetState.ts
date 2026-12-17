import {
  accumulateGlobalStateDeltas,
  advanceFieldNodeRevealSequence,
  FieldNodeEventType,
  publishGlobalStateDeltas,
  queueNonSettleEvent,
} from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import { assertFieldNodeWritable, settleFieldNodeInteraction } from '../../../calculate';
import type { NodeStateFlags } from '../../../../foundations/types/state';
import { scheduleFieldNodeRevealDrop } from '../../../validate';
import { closeNonSettleEntry } from '../chain/closeNonSettleEntry';
import { refuseListenerFeedback } from '../chain/refuseListenerFeedback';
import { assertNotInDelivery } from '../report/assertNotInDelivery';

/**
 * Patch a live occurrence's interaction flags without settling its source.
 * @param node - Occurrence whose local state is changed
 * @param state - Own-key flags to merge with the current state
 * @returns Nothing; delivery is synchronous outside a public write
 */
export const dispatchSetState = <Self extends FieldNodeRecord<Self>>(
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
  const previous = node.__state__;
  settleFieldNodeInteraction(node, state);
  if (previous === node.__state__) return;
  // The open batch edge counts a settled state change from its first state.
  if (!(node.__deliveryChanges__ & FieldNodeEventType.UpdateState)) {
    const deltas = new Map<string, number>();
    accumulateGlobalStateDeltas(deltas, previous, node.__state__, state);
    publishGlobalStateDeltas(node.rootNode, deltas);
  }
  runtime.hasStateChanged = true;
  queueNonSettleEvent(node, FieldNodeEventType.UpdateState, node.__state__);
  try {
    closeNonSettleEntry(node);
  } finally {
    if (!runtime.entryDepth) scheduleFieldNodeRevealDrop(node);
  }
};
