import type { FieldSource } from '../../../types/sourceState';

/**
 * Locate the live record whose inactive projection lists this source.
 * @param sources - Committed store keyed by binding
 * @param live - Published records keyed by live binding
 * @param source - Inactive source to publish
 * @returns Owning record when the source has an individual entry in the inactive projection
 */
export function findInactiveSourceOwner<Self>(
  sources: ReadonlyMap<string, FieldSource>,
  live: ReadonlyMap<string, Self>,
  source: FieldSource,
): Self | undefined {
  let child = source;
  let slot = child.parentSlot;
  let owner: Self | undefined;
  let isWithinLiveExtent = false;
  let isWithinInactiveExtent = false;
  let isRetained = source.isRetainedOnDeparture === true;
  while (slot !== undefined) {
    const host = live.get(slot);
    const parent = sources.get(slot);
    if (!parent) break;
    owner ??= host;
    if (parent.array?.isExtentOnly) {
      isRetained ||= child.isRetainedOnDeparture === true;
      if (host === undefined) isWithinInactiveExtent = true;
      else isWithinLiveExtent = true;
    } else if (owner === undefined && parent.rawContainer === 'array')
      return undefined;
    child = parent;
    slot = child.parentSlot;
  }
  if (isWithinInactiveExtent) return isRetained ? owner : undefined;
  if (
    isWithinLiveExtent &&
    !isRetained &&
    source.rawContainer !== 'array'
  )
    return undefined;
  return owner;
}
