import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import type { PendingFormErrorRecord } from '../../../../../errors';
import type { ChainRuntime, WarningRuntime } from '../types/runtime';
import { indexFieldNodeWarning } from './indexFieldNodeWarning';

/**
 * Keep a warning until the chain delivers it, and add it to the open chain's occurrences.
 * Whether the warning is owed, and once per what, is the caller's decision.
 * @param runtime - Tree the warning belongs to
 * @param key - Structured warning identity
 * @param record - The finished warning
 * @param path - Data path the warning is indexed under; absent for schema- and form-level warnings
 * @returns Nothing
 */
export const queueWarningRecord = (
  runtime: WarningRuntime & Pick<ChainRuntime<unknown>, 'chainOccurrences'>,
  key: string,
  record: PendingFormErrorRecord,
  path?: string,
): void => {
  indexFieldNodeWarning(runtime, key, path, record);
  runtime.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
};
