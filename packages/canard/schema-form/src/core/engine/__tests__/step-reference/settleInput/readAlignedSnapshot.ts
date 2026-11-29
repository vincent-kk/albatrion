import { alignLoadSnapshot } from '../alignLoadSnapshot';
import { listFields } from '../listFields';
import type { Reading, Slot, Template, Value } from '../types';

/**
 * Preserve loaded data within a load and align ordinary resizes.
 * @param template - Form schema used for array snapshot addressing.
 * @param data - Snapshot updated by any explicit structural edit.
 * @param counts - Starting slot counts by storage identity.
 * @param root - Source tree at the chosen checkpoint.
 * @param readings - Liveness at the same checkpoint.
 * @param isLoad - Whether the operation loads a scope.
 * @returns Snapshot aligned to the current layout.
 */
export function readAlignedSnapshot(
  template: Template,
  data: Value,
  counts: ReadonlyMap<number, number>,
  root: Slot,
  readings: ReadonlyMap<string, Reading>,
  isLoad: boolean,
): Value {
  return isLoad
    ? data
    : alignLoadSnapshot(
        template,
        data,
        counts,
        listFields(template, root),
        readings,
      );
}
