import type { PendingFormErrorRecord } from '../../../../../../../errors';
import type { WarningRuntime } from '../../../../../structures/record';

/** Annotates the lazily created `pendingWarningRecords`; an argument-less `new Map()` would be `Map<any, any>`. */
type PendingWarningRecords = Map<string, PendingFormErrorRecord>;

/**
 * Keep the warnings a retired tree had not delivered; the chain's occurrences, which also hold them, move on their own.
 * @param previous - Runtime of the retired tree
 * @param next - Runtime that delivers them from now on
 */
export const adoptPendingWarnings = (
  previous: WarningRuntime,
  next: WarningRuntime,
): void => {
  if (!previous.pendingWarningRecords?.size) return;
  const records: PendingWarningRecords = (next.pendingWarningRecords ??=
    new Map());
  for (const [key, record] of previous.pendingWarningRecords)
    records.set(key, record);
};
