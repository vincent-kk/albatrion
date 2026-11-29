import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { arraySlots } from './arraySlots';
import { createSlot } from './createSlot';
import { editTupleExtras } from './editArray/editTupleExtras';
import { isArrayTemplate } from './isArrayTemplate';
import type { ArrayEdit, Field } from './types';
import { writeSource } from './writeSource';
import type { WriteContext } from './writeSource';

/**
 * Edit array membership while carrying every surviving slot with its item.
 * @param root - Form root used for creating an array item.
 * @param array - Runtime field receiving the edit.
 * @param operation - Push, insert, or remove.
 * @param context - Storage policy for a newly allocated item.
 * @param discardLifetime - Remove memory of a displaced fixed-position node.
 * @returns Previous array extent of an effective edit, including its opaque positions.
 */
export function editArray(
  root: Field,
  array: Field,
  operation: ArrayEdit,
  context: WriteContext,
  discardLifetime: (slot: number) => void,
): number | undefined {
  if (!isArrayTemplate(array.template))
    throw new OutsideReferenceError(operation.kind);
  const { prefixItems, items: tail } = array.template;
  const fixed = prefixItems?.length ?? 0;
  const extent = array.slot.itemCount ?? 0;
  const includesExtras = prefixItems !== undefined && !tail;
  const previousCount =
    includesExtras && operation.kind === 'remove'
      ? extent
      : Math.max(fixed, extent);
  const index = operation.kind === 'push' ? previousCount : operation.index;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > previousCount ||
    (index === previousCount && operation.kind === 'remove')
  )
    return undefined;
  if (includesExtras) {
    editTupleExtras(
      array,
      prefixItems,
      operation,
      index,
      previousCount,
      context,
      discardLifetime,
    );
    return previousCount;
  }
  if (index < fixed)
    throw new OutsideReferenceError('prefixItems: fixed position');
  const items = [...arraySlots(array.slot).values()].slice(0, previousCount);
  if (operation.kind === 'remove') items.splice(index, 1);
  else {
    if (!tail) throw new OutsideReferenceError('prefixItems: list tail');
    items.splice(index, 0, createSlot(tail, context.allocate, context.lineage));
  }
  array.slot.itemCount = items.length;
  const next = new Map(items.map((item, index) => [String(index), item]));
  if (array.slot.itemChildren) array.slot.itemChildren = next;
  else array.slot.children = next;
  if (operation.kind !== 'remove')
    writeSource(
      root.slot,
      root.template,
      { path: append(array.path, String(index)), value: operation.value },
      context,
    );
  return previousCount;
}
