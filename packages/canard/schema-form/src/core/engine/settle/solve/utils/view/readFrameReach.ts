import type { FieldReading } from '../../../types/solvedState';

/** Children whose frame differs: all of them, or the array items from `first` up to `end`. */
export type FrameReach = true | { readonly first: number; readonly end: number } | undefined;

/** The members of a reading a child's frame reads. */
type FrameReading = Pick<FieldReading, 'output' | 'localOutput'>;

/**
 * The frame rule: which children of a reached occurrence consume a frame entry that differs from
 * the one their held results were computed with. Every child does below an occurrence that is not
 * live or has no held result, or whose `output` or `localOutput` is a container on one side only;
 * where an array's two lengths differ, the items from the shorter length on do. A container a derived
 * value overwrites, and an occurrence whose lifetime a list edit moved to another pointer, have every
 * child projected again, so the journal names them and the rule does not ask about either.
 * @param held - The reading the preceding committed view holds for its lifetime; absent when not live or entering
 * @param reading - The reading the occurrence publishes, or builds when not live
 * @returns The children the frame rule makes due
 */
export function readFrameReach(
  held: FrameReading | undefined,
  reading: FrameReading | undefined,
): FrameReach {
  if (!held || !reading) return true;
  let first = Infinity;
  let end = 0;
  for (const member of ['output', 'localOutput'] as const) {
    const before = held[member];
    const after = reading[member];
    if (isContainer(before) !== isContainer(after)) return true;
    if (!Array.isArray(before) || !Array.isArray(after) || before.length === after.length) continue;
    first = Math.min(first, before.length, after.length);
    end = Math.max(end, after.length);
  }
  return first < end ? { first, end } : undefined;
}

/**
 * Whether a value is an object or an array.
 * @param value - A published output
 */
function isContainer(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}
