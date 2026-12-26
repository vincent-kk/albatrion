import { isArrayIndex } from '@winglet/common-utils/filter';

import { atOrBelow } from '../atOrBelow';
import type { Projection } from '../project';
import type { Field } from '../types';

/**
 * Identify a later item whose omission can change whether a read has a position.
 * @param field - Potential contributor to an array's trailing extent.
 * @param path - Resolved address read by the occurrence.
 * @param projection - Selections before the component's first sweep.
 * @returns Whether the field participates in the read's trailing-extent decision.
 */
export function readsTrailingExtent(
  field: Field,
  path: string,
  projection: Projection,
): boolean {
  for (let item: Field | undefined = field; item?.parent; item = item.parent) {
    if (item.itemIndex === undefined) continue;
    const owner = item.parent;
    const reading =
      projection.bySlot.get(owner.slot.id) ??
      projection.closingChildren.get(owner.slot.id);
    if (
      !reading?.omitTrailingEmpty ||
      path === owner.path ||
      !atOrBelow(owner.path, path)
    )
      continue;
    const index = path.slice(owner.path.length + 1).split('/', 1)[0];
    if (isArrayIndex(index) && Number(index) <= item.itemIndex) return true;
  }
  return false;
}
