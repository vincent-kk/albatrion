import type { ModelValue } from '../../../types/modelData';
import type { OriginalLayout } from '../../../types/originalLayout';
import type { PublishedReadings } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { remapArrayOrigins } from './remapArrayOrigins';

/**
 * Update array origins for membership changed at the chosen checkpoint.
 * @param data - Original load data.
 * @param layout - Positional alignment before the whole write.
 * @param before - Installed sources when the caller entered, empty on first publication.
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
  if (before.size === 0) return layout;
  const edits = new Map<string, FieldSource | undefined>();
  chosen.flushThrough((slot, source) => edits.set(slot, source));
  const changed: {
    source: FieldSource;
    length: number;
    survivingLength: number;
  }[] = [];
  for (const [slot, source] of edits) {
    if (source === undefined) continue;
    const previous = before.get(slot);
    const selected =
      source.instance === undefined
        ? undefined
        : readings.fields.get(source.instance);
    if (
      selected?.strategy === 'terminal' ||
      (previous?.lastStrategy === 'terminal' &&
        previous.nodeType === source.nodeType)
    )
      continue;
    const length = source.array?.length;
    const previousLength = previous?.array?.length;
    if (length === undefined && previousLength === undefined) continue;
    if (length !== undefined && !isLive(source, readings)) continue;
    const replaced =
      previous?.nodeType !== undefined &&
      source.nodeType !== undefined &&
      previous.nodeType !== source.nodeType;
    if (length === previousLength && !replaced) continue;
    changed.push({
      source,
      length: length ?? 0,
      survivingLength: replaced ? 0 : (previousLength ?? 0),
    });
  }
  changed.sort((a, b) => a.source.path.length - b.source.path.length);
  for (const { source, length, survivingLength } of changed) {
    const positions = Array.from({ length }, (_, index) =>
      index < survivingLength ? index : -1,
    );
    layout = remapArrayOrigins(data, layout, source.path, positions);
  }
  return layout;
}

/**
 * Tell whether a source's lifetime is live in the checkpoint's readings.
 * @param source - Array source of the checkpoint
 * @param readings - Live readings keyed by instance
 * @returns True when the source's instance has a live reading bound to the same slot
 */
const isLive = (source: FieldSource, readings: PublishedReadings): boolean =>
  source.instance !== undefined &&
  readings.fields.get(source.instance)?.slot === source.slot;
