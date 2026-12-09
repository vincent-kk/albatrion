import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

/**
 * Choose the `inactiveValues` list a record publishes, keeping the previous list while its entries are the same objects.
 * @param previous - The record's last published list, absent when it never had one
 * @param entries - Frozen entries for this boundary in listing order
 * @returns The previous list when every entry is the same object; the shared empty list when
 * the list became empty; absence when the record never had entries; otherwise the frozen entries
 */
export function reuseInactiveList(
  previous: readonly { readonly path: string; readonly value: unknown }[] | undefined,
  entries: readonly { readonly path: string; readonly value: unknown }[],
): readonly { readonly path: string; readonly value: unknown }[] | undefined {
  if (!entries.length) return previous && EMPTY_ARRAY;
  if (
    previous?.length === entries.length &&
    entries.every((entry, index) => entry === previous[index])
  )
    return previous;
  return Object.freeze(entries);
}
