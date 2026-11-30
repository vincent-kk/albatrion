import type { FoldedSlot, ItemFoldSource } from '../itemFoldState';
import type { Projection } from '../project';
import type { Field, Reading, Slot } from '../types';
import { listStoredSources } from './restoreMiddleSources/listStoredSources';
import { restoreSource } from './restoreMiddleSources/restoreSource';

/**
 * Restore caller sources for the instances live only in completed middle solutions.
 * @param root - Working source tree and its schema.
 * @param caller - Snapshot after routing the caller's writes to the selected fold.
 * @param start - Prior commit by lifetime.
 * @param liveDuringSolve - Lifetimes live in any completed solution of the operation.
 * @param final - Readings of the final solution by slot identity.
 */
export function restoreMiddleSources(
  root: Field,
  caller: Slot,
  start: ReadonlyMap<number, Reading>,
  liveDuringSolve: ReadonlySet<number>,
  final: Projection,
): void {
  const liveAtCommit = new Set<number>();
  for (const reading of final.bySlot.values())
    if (reading.isLive) liveAtCommit.add(reading.instance);
  const middle = (instance: number) =>
    !start.get(instance)?.isLive && !liveAtCommit.has(instance);
  if (![...liveDuringSolve].some(middle)) return;

  const originals = new Map<number, FoldedSlot>();
  for (const { slot, source } of listStoredSources(root.template, caller))
    if (slot === source) originals.set(slot.id, slot);

  for (const { slot, source, key, template } of listStoredSources(
    root.template,
    root.slot,
  )) {
    const { instance } = source;
    if (!liveDuringSolve.has(instance) || !middle(instance)) continue;
    restoreSource(
      template,
      source,
      selectCallerSource(originals.get(slot.id), key),
    );
  }
}

/**
 * Find the candidate's caller source even if that candidate was inactive.
 * @param original - The caller's storage at this position.
 * @param key - The candidate whose source is being restored.
 * @returns Its source at the end of caller writes, if supplied or retained.
 */
function selectCallerSource(
  original: FoldedSlot | undefined,
  key: string | undefined,
): ItemFoldSource | undefined {
  const fold = original?.itemFold;
  if (key === undefined || !fold || fold.key === key) return original;
  return fold.retained.get(key);
}
