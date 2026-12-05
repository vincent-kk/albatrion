import type { SolvedBaseline } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { withOwnSource } from '../../../utils/sources/withOwnSource';

/**
 * Restore the minimum space for children of a departing container whose source survived,
 * the departing children's own settings and children already inactive at the last commit alike.
 * @param view - Working version after the per-field departure settings ran
 * @param store - Sources at this checkpoint, before the departure settings
 * @param written - Slots whose departure setting replaced or cleared the source
 * @param baseline - Preceding live fields, distinguishing already inactive children from departing children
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
  const retained = new Set<string>();
  for (const { slot, owner: ownerSlot, path } of children) {
    const key = path.at(-1);
    const child = view.get(slot);
    const owner = view.get(ownerSlot);
    if (
      !child ||
      (child.value === undefined &&
        !child.rawContainer &&
        child.retainedItemCount === undefined &&
        !retained.has(child.slot)) ||
      owner?.storage !== 'split' ||
      owner.value !== undefined
    )
      continue;
    retained.add(ownerSlot);
    if (
      (child.instance === undefined || !baseline.fields.has(child.instance)) &&
      !child.isRetainedOnDeparture
    )
      view.set(slot, { ...child, isRetainedOnDeparture: true });
    if (
      typeof key !== 'number' ||
      owner.rawContainer === 'object' ||
      (owner.rawContainer !== 'array' &&
        owner.retainedItemCount === undefined &&
        (owner.instance === undefined ||
          !baseline.fields.get(owner.instance)?.isArrayBranch)) ||
      Math.max(owner.array?.length ?? 0, owner.retainedItemCount ?? 0) > key
    )
      continue;
    const contents =
      owner.rawContainer === 'array'
        ? {
            storage: owner.storage,
            rawContainer: owner.rawContainer,
            array: owner.array,
            value: undefined,
          }
        : { storage: owner.storage, value: undefined };
    view.set(owner.slot, withOwnSource(owner, contents, undefined, key + 1));
  }
}
