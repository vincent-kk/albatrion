import type { ModelValue } from '../../../types/modelData';
import type { OriginalLayout } from '../../../types/originalLayout';
import type { PublishedReadings } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { remapArrayOrigins } from './remapArrayOrigins';

/**
 * Update origins for live arrays resized at the chosen checkpoint.
 * @param data - Original load data.
 * @param layout - Positional alignment before the whole write.
 * @param before - Installed sources when the caller entered.
 * @param chosen - Source edits of the operation's selected checkpoint.
 * @param readings - Live readings of the same checkpoint, the diagnostic sweep when the first solve failed.
 * @returns Alignment retaining original values at surviving positions and absence at new ones.
 */
export function alignWrittenArrayOrigins(
  data: ModelValue,
  layout: OriginalLayout | undefined,
  before: ReadonlyMap<string, FieldSource>,
  chosen: StoreOverlay<string, FieldSource>,
  readings: PublishedReadings,
): OriginalLayout | undefined {
  const edits = new Map<string, FieldSource | undefined>();
  chosen.flushThrough((slot, source) => edits.set(slot, source));
  const resized = [...edits.values()]
    .filter(
      (source) =>
        source !== undefined &&
        (source.array?.length ?? 0) !==
          (before.get(source.slot)?.array?.length ?? 0),
    )
    .sort((a, b) => (a?.path.length ?? 0) - (b?.path.length ?? 0));
  for (const source of resized) {
    if (!source || !isLive(source, readings)) continue;
    const length = source.array?.length ?? 0;
    const positions = Array.from({ length }, (_, index) => index);
    layout = remapArrayOrigins(data, layout, source.path, positions);
  }
  return layout;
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
