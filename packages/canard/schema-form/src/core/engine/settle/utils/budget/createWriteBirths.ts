import type {
  AppliedWrite,
  ArrayAllocation,
  WriteBirth,
  WriteBirths,
} from '../../types/writeStep';

/**
 * Index the allocation facts stamped by effective writes in canonical order.
 * @param writes - The only writes applied in this step.
 * @returns An index whose slot and gap lookups need no source reads.
 */
export function createWriteBirths(
  writes: readonly AppliedWrite[],
): WriteBirths {
  const slots = new Map<string, WriteBirth>();
  const gaps = new Map<string, (ArrayAllocation & WriteBirth)[]>();
  for (const [ordinal, write] of writes.entries()) {
    if (!write.allocations) continue;
    const birth = { ordinal, lineage: write.inheritedCounts };
    for (const slot of write.allocations.slots)
      if (!slots.has(slot)) slots.set(slot, birth);
    for (const { parent, start, end } of write.allocations.gaps) {
      let ranges = gaps.get(parent);
      if (!ranges) gaps.set(parent, (ranges = []));
      const afterPrevious = Math.max(start, ranges.at(-1)?.end ?? 0);
      if (afterPrevious < end)
        ranges.push({ start: afterPrevious, end, ...birth });
    }
  }
  return { slots, gaps };
}
