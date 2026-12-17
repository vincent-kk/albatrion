import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';

import {
  FieldNodeRevisionLedger,
  advanceFieldNodeRevision,
} from '../../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../../structures/record';

/**
 * Count every event bit a node owes in its revision ledger, and clear the debt.
 * @param node - Live node with a non-empty pending mask
 * @param silent - Whether no listener receives the events, so only the revisions move
 */
export const publishPendingRevision = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  silent: boolean,
): void => {
  if (silent)
    advanceFieldNodeRevision(node, node.__pendingRevisionMask__, silent);
  else
    node.__revisionLedger__ = new FieldNodeRevisionLedger(
      node.__revisionLedger__,
      node.__pendingRevisionMask__,
    );
  node.__pendingRevisionMask__ = BIT_MASK_NONE;
};
