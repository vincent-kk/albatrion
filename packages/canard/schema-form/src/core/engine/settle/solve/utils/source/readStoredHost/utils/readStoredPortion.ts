import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import { isPlainValueObject } from '../../../../../utils/readings/isPlainValueObject';
import { indexStoredChildren } from './indexStoredChildren';
import { readStoredArray } from './readStoredArray';
import { readStoredChild } from './readStoredChild';
import { readStoredObject } from './readStoredObject';
import type {
  StoredChildReader,
  StoredPortion,
  StoredRead,
} from './storedPortion';

/**
 * Read one raw portion through its candidate-owned or opaque descendants.
 * @param reading - Static address rules and typed source lookup.
 * @param layouts - All authored templates at the current address.
 * @param portion - Selected candidate data and its storage ancestry.
 * @returns Raw data filtered at this address and below.
 */
export function readStoredPortion(
  reading: StoredRead,
  layouts: readonly BlueprintNode[],
  portion: StoredPortion,
): ModelValue {
  const { value, source, projected } = portion;
  if (layouts.length === 0 && projected) layouts = [projected.template];
  const object =
    source?.object ?? (isPlainValueObject(value) ? value : undefined);
  const array = isArray(value) ? value : undefined;
  if (!object && !array && !source?.array) return value;
  if (!source?.rawContainer && layouts.length === 0 && !portion.opaque?.length)
    return value;
  const owner = {
    ...reading,
    source,
    layouts,
    store: projected?.candidateSources ?? portion.store,
    opaque: [
      ...(portion.opaque ?? []),
      ...layouts.flatMap(({ readOpaqueSourceLayout }) =>
        readOpaqueSourceLayout ? [readOpaqueSourceLayout()] : [],
      ),
    ],
    children: indexStoredChildren(source, projected),
  };
  const child: StoredChildReader = (part, fallback, templates) => {
    const selected = readStoredChild(owner, part, fallback, templates);
    return selected && readStoredPortion(reading, templates, selected);
  };
  return object
    ? readStoredObject(
        object,
        layouts,
        source?.rawContainer === 'object',
        child,
      )
    : readStoredArray(array, source?.array, layouts, child);
}
