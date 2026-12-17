import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import type { PendingFormErrorRecord } from '../../../../../../../errors';
import { indexFieldNodeWarning } from '../../../../../structures/record';
import type { ChainOccurrence, WarningRuntime } from '../../../../../structures/record';

/**
 * Empty the tree's pending warnings at the end of a chain, and forget the path index of each warning whose key a later
 * load has already retired.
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
  for (const [key, record] of warnings) {
    if (
      !occurrences.some(
        (item) => item.kind === CHAIN_OCCURRENCE_RECORD && item.record === record,
      )
    )
      undelivered.push(record);
    if (!runtime.warningKeys?.has(key)) {
      const parts: unknown = JSON.parse(key.startsWith('[') ? key : 'null');
      const path = isArray(parts) ? parts[1] : undefined;
      indexFieldNodeWarning(
        runtime,
        key,
        typeof path === 'string' ? path : undefined,
        undefined,
        true,
      );
    }
  }
  warnings.clear();
  return undelivered;
};
