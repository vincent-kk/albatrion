// Frozen for judge W from src/core/engine/settle/utils/budget/readWriteBirth.ts at 544b08ba1.
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';
import type { WriteBirth, WriteBirths } from '@/schema-form/core/engine/settle/types/writeStep';

/**
 * Read the first write that allocated this slot or extended its enclosing array past it.
 * @param births - Indexed allocations of the current step.
 * @param source - Projected lifetime at the potentially allocated binding.
 * @returns The allocating write, if the lifetime was created in application.
 */
export function readWriteBirth(
  births: WriteBirths | undefined,
  source: FieldSource,
): WriteBirth | undefined {
  if (!births) return undefined;
  const direct = births.slots.get(source.slot);
  const index = source.path.at(-1);
  if (typeof index !== 'number' || source.parentSlot === undefined)
    return direct;
  const ranges = births.gaps.get(source.parentSlot);
  if (!ranges?.length) return direct;
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (ranges[mid].end <= index) low = mid + 1;
    else high = mid;
  }
  const gap = ranges[low];
  return gap && gap.start <= index && (!direct || gap.ordinal < direct.ordinal)
    ? gap
    : direct;
}
