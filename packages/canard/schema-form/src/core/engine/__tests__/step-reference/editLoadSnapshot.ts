import { isArray } from '@winglet/common-utils/filter';

import type { Field, Settlement, Template, Value } from './types';
import { workingOutput } from './workingOutput';

/**
 * Move the load snapshot with an effective positional array edit.
 * @param template - Form schema used to create missing ancestors.
 * @param data - Snapshot of the last load.
 * @param array - Edited array with its new layout.
 * @param operation - Edit whose position and input determine the snapshot change.
 * @param previousCount - Array length before the edit.
 * @returns Snapshot with inherited slot data and the explicit new item if supplied.
 */
export function editLoadSnapshot(
  template: Template,
  data: Value,
  array: Field,
  operation: Extract<Settlement, { kind: 'push' | 'remove' | 'swap' }>,
  previousCount: number,
): Value {
  const view = workingOutput(template, data);
  const previous = view.read(array.path);
  const items = Array.from({ length: previousCount }, (_, index) =>
    isArray(previous) ? previous[index] : undefined,
  );
  if (operation.kind === 'push') items.push(operation.value);
  else if (operation.kind === 'remove') items.splice(operation.index, 1);
  else
    [items[operation.first], items[operation.second]] = [
      items[operation.second],
      items[operation.first],
    ];
  view.write(array.path, items);
  return view.read('');
}
