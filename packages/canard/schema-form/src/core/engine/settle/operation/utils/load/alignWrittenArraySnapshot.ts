import { isArray } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';
import type { PublishedReadings } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import { readPathValue } from '../../../utils/readings/readPathValue';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { writePath } from '../writes/writePath';

/**
 * Align snapshot lengths of the live arrays changed by the selected operation.
 * An array that is not live at the checkpoint, such as one beneath an ancestor written `null`, keeps its snapshot.
 * @param snapshot - Aligned load data before this whole write.
 * @param before - Installed sources when the caller entered.
 * @param chosen - Source edits of the operation's selected checkpoint.
 * @param readings - Live readings of the same checkpoint, the diagnostic sweep when the first solve failed.
 * @returns Snapshot retaining the original values at every surviving index.
 */
export function alignWrittenArraySnapshot(
  snapshot: ModelValue,
  before: ReadonlyMap<string, FieldSource>,
  chosen: StoreOverlay<string, FieldSource>,
  readings: PublishedReadings,
): ModelValue {
  const edits = new Map<string, FieldSource | undefined>();
  chosen.flushThrough((slot, source) => edits.set(slot, source));
  const resized = [...edits.values()]
    .filter((source) => source !== undefined && (source.array?.length ?? 0) !== (before.get(source.slot)?.array?.length ?? 0))
    .sort((a, b) => (a?.path.length ?? 0) - (b?.path.length ?? 0));
  for (const source of resized) {
    if (!source || !isLive(source, readings)) continue;
    const previous = readPathValue(snapshot, source.path);
    const length = source.array?.length ?? 0;
    if ((isArray(previous) && previous.length === length) || (!isArray(previous) && length === 0)) continue;
    const aligned = Array.from({ length }, (_, index) => isArray(previous) ? previous[index] : undefined);
    snapshot = writePath(snapshot, source.path, aligned);
  }
  return snapshot;
}

/**
 * Tell whether a source's lifetime is live in the checkpoint's readings.
 * @param source - Resized source of the checkpoint
 * @param readings - Live readings keyed by instance
 * @returns True when the source's instance has a live reading bound to the same slot
 */
const isLive = (source: FieldSource, readings: PublishedReadings): boolean =>
  source.instance !== undefined &&
  readings.fields.get(source.instance)?.slot === source.slot;
