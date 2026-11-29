import { arraySlots } from '../arraySlots';
import { createSlot } from '../createSlot';
import { keptSource } from '../keptSource';
import type { ArrayEdit, Field, Slot, Template } from '../types';
import { writeSource } from '../writeSource';
import type { WriteContext } from '../writeSource';

/**
 * Move tuple contents through fixed templates and opaque positions.
 * @param array - Tuple occurrence owning the fixed slots and opaque extras.
 * @param prefix - Schema templates at fixed addresses.
 * @param operation - The accepted positional edit.
 * @param index - Actual index where the input or removal applies.
 * @param previousCount - Extent before the edit, including any prefix places supplied by insertion.
 * @param context - Allocation and ancestry of new fields.
 * @param discardLifetime - Clear comparison keys and marks at a replaced fixed slot.
 */
export function editTupleExtras(
  array: Field,
  prefix: readonly Template[],
  operation: ArrayEdit,
  index: number,
  previousCount: number,
  context: WriteContext,
  discardLifetime: (slotId: number) => void,
): void {
  const { slot, template } = array;
  const previous = keptSource(slot);
  const values = Array.from({ length: previousCount }, (_, position) =>
    Array.isArray(previous) ? previous[position] : undefined,
  );
  if (operation.kind === 'remove') values.splice(index, 1);
  else values.splice(index, 0, operation.value);
  writeSource(
    slot,
    template,
    { path: '', value: values },
    {
      ...context,
      preserveChildSources: true,
    },
  );
  const items = arraySlots(slot);
  const childContext = { ...context, before: new Map() };
  for (let position = index; position < prefix.length; position++) {
    const template = prefix[position];
    const name = String(position);
    const existing = items.get(name);
    const anchor: Slot | undefined = existing && {
      id: existing.id,
      instance: context.allocate(),
      raw: undefined,
      children: new Map(),
      lineage: context.lineage,
    };
    if (existing) discardLifetime(existing.id);
    const child = createSlot(
      template,
      context.allocate,
      context.lineage,
      anchor,
    );
    writeSource(
      child,
      template,
      { path: '', value: values[position] },
      childContext,
    );
    items.set(name, child);
  }
}
