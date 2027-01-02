import { listFields } from '../listFields';
import type { Projection } from '../project';
import type { Field, Reading, Slot } from '../types';
import { restoreSource } from './restoreMiddleSources/restoreSource';

/**
 * Restore caller sources for the instances live only in completed middle solutions.
 * @param root - Working source tree and its schema.
 * @param caller - Snapshot after applying the caller's writes.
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

  const originals = new Map(
    listFields(root.template, caller).map(({ slot }) => [slot.id, slot]),
  );
  for (const { slot, template } of listFields(root.template, root.slot)) {
    if (!liveDuringSolve.has(slot.instance) || !middle(slot.instance))
      continue;
    const original = originals.get(slot.id);
    restoreSource(template, slot, original);
  }
}
