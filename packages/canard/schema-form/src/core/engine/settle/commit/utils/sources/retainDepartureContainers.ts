import type { InstanceId } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldReading } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/operation/StoreOverlay';

/**
 * Restore the minimum space for departing children whose source survived.
 * @param view - Working version after the per-field departure settings ran
 * @param entries - Departing children in the same parent-first order as the settings
 * @param sources - Original binding for each lifetime at this checkpoint
 * @param departures - Decisions that can change a departing container's raw value
 */
export function retainDepartureContainers(
  view: StoreOverlay<string, FieldSource>,
  entries: readonly FieldReading[],
  sources: ReadonlyMap<InstanceId, FieldSource>,
  departures: ReadonlyMap<InstanceId, { value: ModelValue } | null>,
): void {
  for (let index = entries.length - 1; index >= 0; index--) {
    const { instance, parent, path } = entries[index];
    if (parent === undefined || !departures.get(parent)) continue;
    const childSlot = sources.get(instance)?.slot;
    const parentSlot = sources.get(parent)?.slot;
    const child = childSlot === undefined ? undefined : view.get(childSlot);
    const owner = parentSlot === undefined ? undefined : view.get(parentSlot);
    if (
      !child ||
      (child.value === undefined && !child.rawContainer) ||
      owner?.storage !== 'split' ||
      owner.value !== undefined
    )
      continue;
    const key = path.at(-1);
    if (typeof key === 'number' && owner.rawContainer !== 'object') {
      if ((owner.array?.length ?? 0) > key) continue;
      view.set(owner.slot, {
        ...owner,
        rawContainer: 'array',
        array: { length: key + 1, rawExtras: owner.array?.rawExtras ?? [] },
      });
    } else if (typeof key === 'string' && owner.rawContainer === undefined)
      view.set(owner.slot, { ...owner, rawContainer: 'object', object: {} });
  }
}
