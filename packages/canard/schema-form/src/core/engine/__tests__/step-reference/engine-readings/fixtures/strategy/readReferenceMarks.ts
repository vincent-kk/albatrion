import type { Slot, State } from '../../../types';

/**
 * Resolve each committed reference lifetime to its own source memory.
 * @param state - Reference state after the boundary.
 * @param previous - Resolution captured at the last successful commit in this history.
 * @returns A mark for each committed lifetime, including explicit false readings.
 */
export function readReferenceMarks(
  state: State,
  previous: ReadonlyMap<number, boolean>,
): ReadonlyMap<number, boolean> {
  if (state.failedReadings) return previous;
  const slots = new Map<number, number>();
  const pending: Slot[] = [state.sources];
  for (const slot of pending) {
    if (slots.has(slot.instance))
      throw new Error('Multiple reference slots for lifetime ' + slot.instance);
    slots.set(slot.instance, slot.id);
    pending.push(
      ...slot.children.values(),
      ...(slot.itemChildren?.values() ?? []),
    );
  }
  const marks = new Map<number, boolean>();
  for (const [path, reading] of state.committed) {
    if (!reading.isLive) continue;
    const slot = slots.get(reading.instance);
    if (slot === undefined)
      throw new Error('Missing committed reference slot at ' + path);
    marks.set(reading.instance, state.memory.marks.has(slot));
  }
  return marks;
}
