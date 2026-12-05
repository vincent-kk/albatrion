import type { CommitChanges } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';
import type { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/**
 * Save the prior bindings of every slot the chosen checkpoint can change.
 * @param sources - Installed raw sources, before the checkpoint is committed.
 * @param checkpoint - Working edits of the chosen checkpoint.
 * @param changes - Source edits authorized during commit, including departures.
 * @returns The inverse raw edits for publication to compare a field's two readings.
 */
export function readPreviousSourceBindings(
  sources: ReadonlyMap<string, FieldSource>,
  checkpoint: StoreOverlay<string, FieldSource>,
  changes: CommitChanges,
): ReadonlyMap<string, FieldSource | undefined> {
  const previous = new Map<string, FieldSource | undefined>();
  checkpoint.flushThrough((slot) => previous.set(slot, sources.get(slot)));
  if (changes.kind !== 'firstSolveFailed') {
    changes.strategySources?.flush((slot) =>
      previous.set(slot, sources.get(slot)),
    );
    for (const { source } of changes.sources)
      previous.set(source.slot, sources.get(source.slot));
  }
  return previous;
}
