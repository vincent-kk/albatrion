import type { State } from '../../../../../structures/state/types/state';

/**
 * Copy the record of an object no field lies below, so that every name of it is a key of the object.
 * @param state - The state; the copy joins `ownRecords`. The record itself is not marked, because the form or the caller
 *   may hold it already.
 * @param source - The record.
 * @returns The copy, which nothing holds yet.
 */
export function copyOwnRecord(
  state: State,
  source: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const record = { ...source };
  state.ownRecords.add(record);
  return record;
}
