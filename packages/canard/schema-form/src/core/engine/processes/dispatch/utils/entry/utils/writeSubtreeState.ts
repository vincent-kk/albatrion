import type { Fn } from '@aileron/declare';

import type { NodeStateFlags } from '../../../../../foundations/types/state';
import {
  accumulateGlobalStateDeltas,
  advanceFieldNodeRevealSequence,
  FieldNodeEventType,
  publishGlobalStateDeltas,
  queueNonSettleEvent,
  visitFieldNodes,
} from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { settleFieldNodeInteraction } from '../../../../calculate';
import { enterNonSettleEntry } from '../../chain/enterNonSettleEntry';
import { closeStateEntry } from './closeStateEntry';

/**
 * Change interaction flags on every live occurrence in a subtree.
 * @param node - Root of the affected subtree
 * @param readChangedKeys - Flags whose keys may change the form-wide state, given an occurrence's earlier flags
 * @param patch - Own-key flags applied to each occurrence; absent clears its flags
 * @returns Nothing; one wave follows the whole traversal outside an entry
 */
export const writeSubtreeState = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  readChangedKeys: Fn<[previous: NodeStateFlags], NodeStateFlags>,
  patch?: NodeStateFlags,
): void => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path)) return;
  if (!enterNonSettleEntry(node)) return;
  const runtime = node.rootNode.runtime;
  advanceFieldNodeRevealSequence(node);
  const deltas = new Map<string, number>();
  visitFieldNodes(node, (current) => {
    if (current.isDetached) return false;
    const previous = current.__state__;
    settleFieldNodeInteraction(current, patch);
    if (previous !== current.__state__) {
      // The open batch edge counts a settled state change from its first state.
      if (!(current.__deliveryChanges__ & FieldNodeEventType.UpdateState))
        accumulateGlobalStateDeltas(
          deltas,
          previous,
          current.__state__,
          readChangedKeys(previous),
        );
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
  closeStateEntry(node);
};
