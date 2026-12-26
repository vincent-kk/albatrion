import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import type { PendingFormErrorRecord } from '../../../../../../../errors';
import type { ChainOccurrence, WarningRuntime } from '../../../../../structures/record';

/**
 * Empty the tree's pending warnings at the end of a chain.
 * @param runtime - Tree whose pending warnings are emptied
 * @param occurrences - Occurrences of the ending chain, which already carry the warnings raised during it
 * @returns The pending warnings no occurrence carries, in the order they were kept
 */
export const takeUndeliveredWarnings = (
  runtime: WarningRuntime,
  occurrences: readonly ChainOccurrence[],
): readonly PendingFormErrorRecord[] => {
  const warnings = runtime.pendingWarningRecords;
  if (!warnings?.size) return EMPTY_ARRAY;
  const undelivered: PendingFormErrorRecord[] = [];
  for (const record of warnings.values())
    if (
      !occurrences.some(
        (item) => item.kind === CHAIN_OCCURRENCE_RECORD && item.record === record,
      )
    )
      undelivered.push(record);
  warnings.clear();
  return undelivered;
};
