import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { arraySlots } from './arraySlots';
import { createSlot } from './createSlot';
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
 * @returns True when the caller changed array membership or position.
 */
export function editArray(
  root: Field,
  array: Field,
  operation: ArrayEdit,
  context: WriteContext,
): boolean {
  if (!isArrayTemplate(array.template))
    throw new OutsideReferenceError(operation.kind);
  const fixed = array.template.prefixItems?.length ?? 0;
  const items = [...arraySlots(array.slot).values()].slice(
    0,
    Math.max(fixed, array.slot.itemCount ?? 0),
  );
  const index = operation.kind === 'push' ? items.length : operation.index;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > items.length ||
    (index === items.length && operation.kind === 'remove')
  )
    return false;
  if (index < fixed)
    throw new OutsideReferenceError('prefixItems: fixed position');
  if (operation.kind === 'remove') items.splice(index, 1);
  else {
    const template = array.template.items;
    if (!template) throw new OutsideReferenceError('prefixItems: list tail');
    items.splice(
      index,
      0,
      createSlot(template, context.allocate, context.lineage),
    );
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
  return true;
}
