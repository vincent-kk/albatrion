import type { State } from '../step-reference/types';

/**
 * Resolve each committed reference lifetime to its own source memory.
 * @param state - Reference state after the boundary.
 * @param slots - Slot bindings from the successful commit, including during diagnostics.
 * @returns A mark for each committed lifetime, including explicit false readings.
 */
export function readReferenceMarks(
  state: State,
  slots: ReadonlyMap<number, number>,
): ReadonlyMap<number, boolean> {
  const marks = new Map<number, boolean>();
  for (const [path, reading] of state.committed) {
    if (!reading.isLive) continue;
    const slot = slots.get(reading.instance);
    if (slot === undefined && reading.nodeType !== 'virtual')
      throw new Error('Missing committed reference slot at ' + path);
    marks.set(reading.instance, slot !== undefined && state.memory.marks.has(slot));
  }
  return marks;
}
