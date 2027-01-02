import type { FieldNodeRecord } from '../../../../../structures/record';
import { scheduleFieldNodeRevealDrop } from '../../../../validate';
import { closeNonSettleEntry } from '../../chain/closeNonSettleEntry';

/**
 * Finish an entry that changed interaction flags, even when its delivery throws.
 * @param node - Occurrence the entry was called on
 * @returns Nothing; outside an open entry the reveal history owed by the change is scheduled for release
 */
export const closeStateEntry = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  const runtime = node.rootNode.runtime;
  try {
    closeNonSettleEntry(node);
  } finally {
    if (!runtime.entryDepth) scheduleFieldNodeRevealDrop(node);
  }
};
