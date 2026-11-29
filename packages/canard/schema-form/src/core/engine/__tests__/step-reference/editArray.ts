import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { isArrayTemplate } from './isArrayTemplate';
import type { Field, Operation } from './types';
import { writeSource } from './writeSource';
import type { WriteContext } from './writeSource';

/**
 * Edit array membership while carrying every surviving slot with its item.
 * @param root - Form root used for creating an array item.
 * @param array - Runtime field receiving the edit.
 * @param operation - Push, remove, or swap.
 * @param context - Storage policy for a newly allocated item.
 * @returns True when the caller changed array membership or position.
 */
export function editArray(
  root: Field,
  array: Field,
  operation: Extract<Operation, { kind: 'push' | 'remove' | 'swap' }>,
  context: WriteContext,
): boolean {
  if (!isArrayTemplate(array.template))
    throw new OutsideReferenceError(operation.kind);
  const fixed = array.template.prefixItems?.length ?? 0;
  const items = [...array.slot.children.values()].slice(
    0,
    Math.max(fixed, array.slot.itemCount ?? 0),
  );
  if (operation.kind === 'push') {
    if (!array.template.items)
      throw new OutsideReferenceError('prefixItems: list tail');
    writeSource(
      root.slot,
      root.template,
      {
        path: append(array.path, String(items.length)),
        value: operation.value,
      },
      context,
    );
    return true;
  }
  if (operation.kind === 'remove') {
    if (
      !Number.isInteger(operation.index) ||
      operation.index < 0 ||
      operation.index >= items.length
    )
      return false;
    if (operation.index < fixed)
      throw new OutsideReferenceError('prefixItems: fixed position');
    items.splice(operation.index, 1);
  } else {
    const first = items[operation.first];
    const second = items[operation.second];
    if (!first || !second || first === second) return false;
    if (operation.first < fixed || operation.second < fixed)
      throw new OutsideReferenceError('prefixItems: fixed position');
    items[operation.first] = second;
    items[operation.second] = first;
  }
  array.slot.itemCount = items.length;
  array.slot.children = new Map(
    items.map((item, index) => [String(index), item]),
  );
  return true;
}
