import type { PointerPositions } from '../../projection/assembleFieldProjection/objectRoutes';
import { readTrimmingRange } from './readTrimmingRange';

/**
 * Resolve publication visibility changes through the current position bindings.
 * @param before - Previous published array end
 * @param after - Current published array end
 * @param positions - Current candidates at each canonical pointer segment
 * @returns Only child ordinals whose positions lie between the two ends.
 */
export function* readTrimmedChildOrdinals(before: number | undefined, after: number | undefined,
  positions: PointerPositions | undefined,
): IterableIterator<number> {
  const range = positions && readTrimmingRange(before, after);
  if (!positions || !range) return;
  for (let index = range.first; index < range.until; index++)
    yield* positions.get(String(index)) ?? [];
}
