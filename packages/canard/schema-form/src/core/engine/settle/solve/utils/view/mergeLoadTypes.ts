import type { FieldReading } from '../../../types/solvedState';
import { mergeInRankOrder } from '../../../utils/order/mergeInRankOrder';

/** The load-list entries the reached occurrences wrote, one column per member, in rank order. */
export interface LoadEntries {
  readonly pointers: string[];
  readonly types: FieldReading['types'][];
  readonly strategies: (FieldReading['strategy'] | undefined)[];
  /** A live occurrence's entry replaces an earlier one at its pointer; a not live one only fills an absent pointer. */
  readonly isLive: boolean[];
  readonly ranks: (readonly number[])[];
}

/**
 * Merge the load lists in rank order, from the first occurrence that starts them on: the entries the
 * reached occurrences wrote, and for each kept live result the entry its reading gives.
 * @param entries - Entries the reached occurrences wrote, in rank order
 * @param fields - The completed view's readings, in rank order
 * @param isKept - Whether a reading is a kept result at or after the start that writes an entry
 * @returns Selected kinds by pointer, and slot strategies by pointer when any occurrence has one
 */
export function mergeLoadTypes(
  entries: LoadEntries,
  fields: Iterable<FieldReading>,
  isKept: (reading: FieldReading) => boolean,
): {
  loadTypes: Map<string, FieldReading['types']>;
  loadStrategies: Map<string, FieldReading['strategy']> | undefined;
} {
  const loadTypes = new Map<string, FieldReading['types']>();
  let loadStrategies: Map<string, FieldReading['strategy']> | undefined;
  const write = (
    pointer: string,
    types: FieldReading['types'],
    strategy: FieldReading['strategy'] | undefined,
    isLive: boolean,
  ) => {
    if (!isLive && loadTypes.has(pointer)) return;
    loadTypes.set(pointer, types);
    if (strategy) (loadStrategies ??= new Map()).set(pointer, strategy);
  };
  mergeInRankOrder(fields, (reading) => (isKept(reading) ? reading.rank : undefined), entries.ranks, {
    held: (reading) => write(reading.context.dataPath, reading.types, reading.strategy, true),
    reached: (index) => write(entries.pointers[index], entries.types[index], entries.strategies[index], entries.isLive[index]),
  });
  return { loadTypes, loadStrategies };
}
