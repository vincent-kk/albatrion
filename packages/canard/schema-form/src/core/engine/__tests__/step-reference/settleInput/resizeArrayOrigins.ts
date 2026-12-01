import { isArrayTemplate } from '../isArrayTemplate';
import { listFields } from '../listFields';
import type { Reading, Slot, State, Template, Value } from '../types';
import { alignArrayOrigins } from './alignArrayOrigins';

/**
 * Align the arrays resized at the selected checkpoint.
 * @param template - Root schema used to enumerate storage occurrences.
 * @param data - Last whole-form load.
 * @param origins - Alignment after preparing the caller's input.
 * @param counts - Previous extent of each array, indexed by its storage identity.
 * @param root - Selected sources.
 * @param readings - Live readings at the selected checkpoint.
 * @returns Alignment with origins only for the surviving positions of resized arrays.
 */
export function resizeArrayOrigins(
  template: Template,
  data: Value,
  origins: NonNullable<State['arrayOrigins']>,
  counts: ReadonlyMap<number, number>,
  root: Slot,
  readings: ReadonlyMap<string, Reading>,
): Map<string, readonly Value[]> {
  const next = new Map(origins);
  for (const field of listFields(template, root)) {
    const { path, slot } = field;
    const reading = readings.get(path);
    const before = counts.get(slot.id) ?? 0;
    const count = slot.itemCount ?? 0;
    if (!isArrayTemplate(field.template) || !reading?.isLive ||
        reading.instance !== slot.instance || count === before)
      continue;
    const positions = Array.from({ length: count }, (_, index) =>
      index < before ? index : undefined,
    );
    alignArrayOrigins(next, data, field, positions);
  }
  return next;
}
