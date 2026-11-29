import { isArray } from '@winglet/common-utils/filter';

import { isArrayTemplate } from '../isArrayTemplate';
import { selectedContainer } from '../selectedContainer';
import type { Field, Reading, Template, Value } from '../types';
import { workingOutput } from '../workingOutput';

/**
 * Reconcile ordinary array resizes with the saved data without copying new edit values into it.
 * @param template - Form schema used to create missing ancestors.
 * @param data - Snapshot of the last load after explicit array edits, if any.
 * @param counts - Starting slot counts indexed by storage identity.
 * @param fields - Final storage layout, parent first.
 * @param readings - Solved liveness at the settlement checkpoint.
 * @returns Snapshot with resized positional data, including empty new positions.
 */
export function alignLoadSnapshot(
  template: Template,
  data: Value,
  counts: ReadonlyMap<number, number>,
  fields: readonly Field[],
  readings: ReadonlyMap<string, Reading>,
): Value {
  let view: ReturnType<typeof workingOutput> | undefined;
  for (const { path, slot, template: fieldTemplate } of fields) {
    const reading = readings.get(path);
    if (
      !isArrayTemplate(fieldTemplate) ||
      !reading?.isLive ||
      reading.instance !== slot.instance ||
      (slot.itemChildren && selectedContainer(reading.types) === 'object')
    )
      continue;
    const count = slot.itemCount ?? 0;
    if (count === (counts.get(slot.id) ?? 0)) continue;
    view ??= workingOutput(template, data);
    const previous = view.read(path);
    if (!isArray(previous) && count === 0) continue;
    view.write(
      path,
      Array.from({ length: count }, (_, index) =>
        isArray(previous) ? previous[index] : undefined,
      ),
    );
  }
  return view ? view.read('') : data;
}
