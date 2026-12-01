import type { SolvedBaseline } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/**
 * Restore the minimum space for children of a departing container whose source survived,
 * the departing children's own settings and children already inactive at the last commit alike.
 * @param view - Working version after the per-field departure settings ran
 * @param store - Sources at this checkpoint, before the departure settings
 * @param written - Slots whose departure setting replaced or cleared the source
 * @param baseline - Preceding live fields, distinguishing an already inactive item from a departing item
 */
export function retainDepartureContainers(
  view: StoreOverlay<string, FieldSource>,
  store: Iterable<FieldSource>,
  written: ReadonlySet<string>,
  baseline: SolvedBaseline,
): void {
  if (written.size === 0) return;
  const children: { slot: string; owner: string; path: FieldSource['path'] }[] =
    [];
  for (const { slot, parentSlot, path } of store)
    if (parentSlot !== undefined && written.has(parentSlot))
      children.push({ slot, owner: parentSlot, path });
  children.sort((left, right) => right.path.length - left.path.length);
  for (const { slot, owner: ownerSlot, path } of children) {
    const key = path.at(-1);
    const child = view.get(slot);
    const owner = view.get(ownerSlot);
    if (
      !child ||
      (child.value === undefined && !child.rawContainer) ||
      owner?.storage !== 'split' ||
      owner.value !== undefined
    )
      continue;
    if (typeof key === 'number' && owner.rawContainer !== 'object') {
      if (
        (!owner.array || owner.array.isExtentOnly) &&
        (child.instance === undefined || !baseline.fields.has(child.instance)) &&
        !child.isRetainedOnDeparture
      )
        view.set(slot, { ...child, isRetainedOnDeparture: true });
      if ((owner.array?.length ?? 0) > key) continue;
      view.set(owner.slot, {
        ...owner,
        rawContainer: 'array',
        array: {
          ...owner.array,
          ...(!owner.array && { isExtentOnly: true }),
          length: key + 1,
          rawExtras: owner.array?.rawExtras ?? [],
        },
      });
    } else if (typeof key === 'string' && owner.rawContainer === undefined)
      view.set(owner.slot, { ...owner, rawContainer: 'object', object: {} });
  }
}
