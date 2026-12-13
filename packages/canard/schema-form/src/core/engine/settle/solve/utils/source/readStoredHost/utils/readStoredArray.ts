import type { BlueprintNode } from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import type { FieldSource } from '../../../../../types/sourceState';
import { readStorageEntries } from '../../../../../utils/sources/readStorageEntries';
import type { StoredChildReader } from './storedPortion';

/**
 * Assemble an array with its installed extent and position order.
 * @param value - Whole opaque payload when the array owns its positions.
 * @param installed - Split array's own length and raw extras, when present.
 * @param layouts - Authored templates addressing numeric positions.
 * @param readChild - Reader for each embedded or separately stored item.
 * @returns Stored positions, using absence for an excluded item.
 */
export function readStoredArray(
  value: readonly ModelValue[] | undefined,
  installed: FieldSource['array'],
  layouts: readonly BlueprintNode[],
  readChild: StoredChildReader,
): ModelValue {
  const extras = new Map(
    installed?.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from(
    { length: installed?.length ?? value?.length ?? 0 },
    (_, position) =>
      readChild(
        position,
        installed ? extras.get(position) : value?.[position],
        readStorageEntries(layouts, position).map(({ node }) => node),
      ),
  );
}
