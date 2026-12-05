import type { PublishedReadings } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readSlotStrategy } from './readSlotStrategy';

/**
 * Identify stored data represented by a terminal payload at an ancestor address.
 * @param sources - Bindings of the selected publication checkpoint
 * @param source - Slot being considered for an independent kept listing
 * @param view - Published solution or diagnostic sweep governing ownership
 * @returns Whether an ancestor slot owns this data as a terminal payload
 */
export function isWithinTerminalSource(
  sources: ReadonlyMap<string, FieldSource>,
  source: FieldSource,
  view: PublishedReadings,
): boolean {
  let parent = source.parentSlot;
  while (parent !== undefined) {
    const ancestor = sources.get(parent);
    if (!ancestor) return false;
    if (readSlotStrategy(ancestor, view) === 'terminal') return true;
    parent = ancestor.parentSlot;
  }
  return false;
}
