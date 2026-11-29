import { same } from './same';
import type { Reading, Result, State } from './types';

/** Net observations at one edge, independent of field-delivery order. */
interface Edge {
  /** Paths whose live value or output changed, including the root. */
  values: string[];
  /** Paths whose membership in the live tree changed. */
  liveness: string[];
  /** Paths live at both boundaries with different effective type lists. */
  types: string[];
  /** Current live paths cleared by an interaction rule anywhere in this boundary. */
  interactionResets: string[];
  /** Root change deliveries requested by the difference in output. */
  onChangeCount: 0 | 1;
}

/**
 * Observe what the boundary of a write, batch, or listener chain delivers.
 * @param before - Form state at entry to that boundary, absent before mount.
 * @param after - Result after the last settlement in the boundary.
 * @returns Net changes as path sets and the aggregate root change count.
 */
export function observeEdge(before: State | undefined, after: Result): Edge {
  const previous = before?.failedReadings ?? before?.committed;
  const current = after.readings;
  const paths = new Set<string>([
    ...(previous?.keys() ?? []),
    ...current.keys(),
  ]);
  const values: string[] = [];
  const liveness: string[] = [];
  const types: string[] = [];
  const interactionResets: string[] = [];
  const cleared = new Set(after.interactionResets);
  for (const path of paths) {
    const left = liveReading(previous?.get(path));
    const right = liveReading(current.get(path));
    if (Boolean(left) !== Boolean(right)) liveness.push(path);
    if (left && right && !same(left.types, right.types)) types.push(path);
    if (right && cleared.has(right.instance)) interactionResets.push(path);
    if (!same(left?.value, right?.value) || !same(left?.output, right?.output))
      values.push(path);
  }
  return {
    values,
    liveness,
    types,
    interactionResets,
    onChangeCount: same(previous?.get('')?.output, current.get('')?.output)
      ? 0
      : 1,
  };
}

/**
 * Select the channels that have an observable field instance.
 * @param reading - Path reading, including latent or missing fields.
 * @returns Reading if the field participates in the live tree.
 */
function liveReading(reading: Reading | undefined): Reading | undefined {
  return reading?.isLive ? reading : undefined;
}
