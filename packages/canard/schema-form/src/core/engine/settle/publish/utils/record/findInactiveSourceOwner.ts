import type { FieldSource } from '../../../types/sourceState';

/**
 * Locate the live record whose inactive projection contains this source.
 * @param sources - Committed store keyed by binding.
 * @param live - Published records keyed by live binding.
 * @param parent - Immediate containing binding.
 * @returns Owning record, or absence when the containing array packs this data.
 */
export function findInactiveSourceOwner<Self>(
  sources: ReadonlyMap<string, FieldSource>,
  live: ReadonlyMap<string, Self>,
  parent: string,
): Self | undefined {
  let slot: string | undefined = parent;
  while (slot !== undefined) {
    const host = live.get(slot);
    if (host !== undefined) return host;
    const source = sources.get(slot);
    if (source?.rawContainer === 'array') return;
    slot = source?.parentSlot;
  }
  return undefined;
}
