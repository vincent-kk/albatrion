import { atOrBelow } from '../atOrBelow';
import { isArrayTemplate } from '../isArrayTemplate';
import { listFields } from '../listFields';
import type { Reading, Slot, State, Template, Value } from '../types';
import { alignArrayOrigins } from './alignArrayOrigins';
import type { OpeningSource } from './openingSource';

/** Array membership and live identity before the checkpoint's writes. */
interface PriorArray {
  /** Installed extent, absent when the array has no stored membership. */
  readonly count: number | undefined;
  /** Last live identity, absent when the condition hid the retained array. */
  readonly instance: number | undefined;
}

/**
 * Align array originals at the selected checkpoint, dropping destroyed membership.
 * @param template - Root schema used to enumerate storage occurrences.
 * @param data - Last whole-form load.
 * @param origins - Alignment after preparing the caller's input.
 * @param previousArrays - Previous membership and live identity by storage slot.
 * @param root - Selected sources.
 * @param readings - Live readings at the selected checkpoint.
 * @param openings - Openings whose transfers preserve original membership alignment.
 * @returns Alignment with surviving originals for resized or replaced arrays.
 */
export function resizeArrayOrigins(
  template: Template,
  data: Value,
  origins: NonNullable<State['arrayOrigins']>,
  previousArrays: ReadonlyMap<number, PriorArray>,
  root: Slot,
  readings: ReadonlyMap<string, Reading>,
  openings?: ReadonlyMap<number, OpeningSource>,
): Map<string, readonly Value[]> {
  const next = new Map(origins);
  const openingPaths = Array.from(openings?.values() ?? [])
    .filter(
      ({ path, instance }) =>
        readings.get(path)?.strategy === 'branch' &&
        readings.get(path)?.instance === instance,
    )
    .map(({ path }) => path);
  for (const field of listFields(template, root)) {
    const { path, slot } = field;
    if (
      slot.isOpaque ||
      !isArrayTemplate(field.template) ||
      openingPaths.some((host) => atOrBelow(host, path))
    )
      continue;
    const previous = previousArrays.get(slot.id);
    // MODEL 86, 411 and decisions.md (“Reset”, “The length of an array is the array's”):
    // installed membership bounds the surviving originals even while the array is hidden.
    const count = slot.itemCount;
    if (count === undefined && previous?.count === undefined) continue;
    const startsOver =
      previous !== undefined &&
      (previous.count === undefined ||
        (previous.instance !== undefined &&
          previous.instance !== slot.instance));
    if (count === previous?.count && !startsOver) continue;
    // A moved descendant can have a fresh slot id with its original alignment already transferred.
    const previousCount = startsOver ? 0 : previous?.count ?? count ?? 0;
    const positions = Array.from({ length: count ?? 0 }, (_, index) =>
      index < previousCount ? index : undefined,
    );
    alignArrayOrigins(next, data, field, positions);
  }
  return next;
}
