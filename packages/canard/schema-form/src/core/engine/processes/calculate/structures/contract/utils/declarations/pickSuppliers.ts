import { orderReferenceSettings } from '../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { ContributionInput } from '../../types/graphInput';

/** Who supplies each setting that takes one value; a setting that nobody states is absent. */
export interface SettingSuppliers<Entry> {
  default?: Entry;
  /** A blank formula supplies as well: it switches off the ones before it. */
  derived?: Entry;
  watch?: Entry;
  inject?: Entry;
  omitEmpty?: Entry;
  omitTrailingEmpty?: Entry;
}

/**
 * Pick the supplier of each setting that takes one value: the last declaration that states it, where a declaration beside a
 * `$ref` comes after its target. Each setting is picked on its own, so a formula and its watch list can have two suppliers.
 * @param entries - The declarations that give settings (`selectFacets`), in total order.
 * @param readInput - Reads the declaration of an entry.
 * @returns The suppliers.
 */
export function pickSuppliers<Entry>(
  entries: readonly Entry[],
  readInput: (entry: Entry) => ContributionInput,
): SettingSuppliers<Entry> {
  const suppliers: SettingSuppliers<Entry> = {};
  const settings = orderReferenceSettings(
    entries,
    (entry) => readInput(entry).referencePriority,
  );
  for (const entry of settings) {
    const input = readInput(entry);
    if (input.default) suppliers.default = entry;
    if (input.derived) suppliers.derived = entry;
    if (input.watch) suppliers.watch = entry;
    if (input.inject) suppliers.inject = entry;
    if (input.omitEmpty !== undefined) suppliers.omitEmpty = entry;
    if (input.omitTrailingEmpty !== undefined)
      suppliers.omitTrailingEmpty = entry;
  }
  return suppliers;
}
