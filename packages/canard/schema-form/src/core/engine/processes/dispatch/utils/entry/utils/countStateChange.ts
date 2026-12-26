import type { NodeStateFlags } from '../../../../../foundations/types/state';
import {
  FieldNodeEventType,
  accumulateGlobalStateDeltas,
} from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Count a patch of a node's flags in the form-wide state. The end of an open entry compares the flags too, so what is
 * counted here has to be what it starts from: it counts a change a settlement began from the first flags, and a node
 * that was never delivered from the flags last counted for it, or from none.
 * @param deltas - Gains the changed counts
 * @param node - Occurrence whose flags were patched
 * @param previous - Its flags before the patch
 * @param changedKeys - Flags whose keys the patch may have changed
 * @returns Nothing; a node that was never delivered keeps its counted flags until its first delivery
 */
export const countStateChange = <Self extends FieldNodeRecord<Self>>(
  deltas: Map<string, number>,
  node: Self,
  previous: NodeStateFlags,
  changedKeys: NodeStateFlags,
): void => {
  if (!node.__isDeliveryInitialized__) {
    accumulateGlobalStateDeltas(
      deltas,
      node.__deliveryPreviousState__ ?? {},
      node.__state__,
    );
    node.__deliveryPreviousState__ = node.__state__;
    node.__deliveryChanges__ |= FieldNodeEventType.UpdateState;
  } else if (!(node.__deliveryChanges__ & FieldNodeEventType.UpdateState))
    accumulateGlobalStateDeltas(deltas, previous, node.__state__, changedKeys);
};
