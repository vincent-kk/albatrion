import { ENGINE_REFRESH_REVISION } from '@/schema-form/constants/engineRefreshRevision';

import {
  EMPTY_REVISION_LEDGER,
  FieldNodeEventType,
  FieldNodeRevisionLedger,
  engineRefreshRevisions,
} from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';

/**
 * Read the sum of commit counts for the selected event bits.
 * @param node - Occurrence carrying its own per-bit ledger
 * @param mask - Selected bits; omitted means all known bits
 * @returns Monotone count independent of listener presence
 */
export const readFieldNodeRevision = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  mask = (FieldNodeEventType.UpdateUnboundError << 1) - 1,
): number => {
  node.runtime.isRevisionObserved = true;
  if (mask === ENGINE_REFRESH_REVISION)
    return engineRefreshRevisions.get(node) ?? 0;
  const ledger = node.__revisionLedger__;
  if (ledger === EMPTY_REVISION_LEDGER) return 0;
  if (ledger instanceof FieldNodeRevisionLedger) return ledger.read(mask);
  let revision = 0;
  for (let bit = 1; bit <= FieldNodeEventType.UpdateUnboundError; bit *= 2)
    if (mask & bit) revision += ledger[bit] ?? 0;
  return revision;
};
