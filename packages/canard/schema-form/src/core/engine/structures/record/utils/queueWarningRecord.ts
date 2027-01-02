import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import type { PendingFormErrorRecord } from '../../../../../errors';
import type { ChainRuntime, WarningRuntime } from '../types/runtime';

/** Annotates the lazily created `pendingWarningRecords`; an argument-less `new Map()` would be `Map<any, any>`. */
type PendingWarningRecords = Map<string, PendingFormErrorRecord>;

/**
 * Keep a warning until the chain delivers it, and add it to the open chain's occurrences.
 * Whether the warning is owed, and once per what, is the caller's decision.
 * @param runtime - Tree the warning belongs to
 * @param key - Structured warning identity
 * @param record - The finished warning
 * @returns Nothing
 */
export const queueWarningRecord = (
  runtime: WarningRuntime & Pick<ChainRuntime<unknown>, 'chainOccurrences'>,
  key: string,
  record: PendingFormErrorRecord,
): void => {
  const records: PendingWarningRecords = (runtime.pendingWarningRecords ??=
    new Map());
  records.set(key, record);
  runtime.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
};
