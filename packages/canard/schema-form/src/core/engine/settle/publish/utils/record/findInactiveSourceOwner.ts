import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { PublishedReadings } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import { isWithinTerminalSource } from '../../../utils/sources/isWithinTerminalSource';

/**
 * Locate the live record whose inactive projection lists this source.
 * @param sources - Committed store keyed by binding
 * @param live - Published records keyed by live binding
 * @param occupied - Addresses already published by live records
 * @param source - Inactive source to publish
 * @param view - Published endpoint used to determine slot ownership
 * @returns Owning record when the source has an individual entry in the inactive projection
 */
export function findInactiveSourceOwner<Self>(
  sources: ReadonlyMap<string, FieldSource>,
  live: ReadonlyMap<string, Self>,
  occupied: ReadonlySet<string>,
  source: FieldSource,
  view: PublishedReadings,
): Self | undefined {
  if (isWithinTerminalSource(sources, source, view)) return undefined;
  let child = source;
  let slot = child.parentSlot;
  let owner: Self | undefined;
  let isPacked = false;
  let isPackedWithinInactiveExtent = false;
  let isPackedRetained = false;
  let isWithinLiveExtent = false;
  let isWithinInactiveExtent = false;
  let isRetained = source.isRetainedOnDeparture === true;
  while (slot !== undefined) {
    const host = live.get(slot);
    const parent = sources.get(slot);
    if (!parent) break;
    owner ??= host;
    const position = child.path.at(-1);
    if (
      parent.retainedItemCount !== undefined &&
      typeof position === 'number' &&
      position >= (parent.array?.length ?? 0)
    ) {
      isRetained ||= child.isRetainedOnDeparture === true;
      if (host === undefined) {
        isWithinInactiveExtent = true;
        isPackedWithinInactiveExtent ||= isPacked;
      } else isWithinLiveExtent = true;
      isPackedRetained ||= isPacked && child.isRetainedOnDeparture === true;
    } else if (
      owner === undefined &&
      parent.rawContainer === 'array' &&
      typeof position === 'number' &&
      position < parent.array.length &&
      !occupied.has(joinPointer(parent.path.map(String)))
    ) {
      isPacked = true;
      isPackedWithinInactiveExtent = false;
      isPackedRetained = parent.isRetainedOnDeparture === true;
    }
    child = parent;
    slot = child.parentSlot;
  }
  if (isPacked && (!isPackedWithinInactiveExtent || isPackedRetained))
    return undefined;
  if (isWithinInactiveExtent) return isRetained ? owner : undefined;
  if (isWithinLiveExtent && !isRetained && source.rawContainer !== 'array')
    return undefined;
  return owner;
}
