import { arrayItemTemplate } from '../arrayItemTemplate';
import { arraySlots } from '../arraySlots';
import { createSlot } from '../createSlot';
import { keptSource } from '../keptSource';
import { replaceOwnSource } from '../replaceOwnSource';
import type { ArrayEdit, Field, Slot, Value } from '../types';
import { writeSource } from '../writeSource';
import type { WriteContext } from '../writeSource';

/**
 * Shift tuple contents and rebind values whose destination uses another template.
 * @param array - Tuple occurrence owning the fixed slots and opaque extras.
 * @param operation - The accepted positional edit.
 * @param index - Actual index where the input or removal applies.
 * @param previousCount - Occupied extent before the edit.
 * @param context - Allocation and ancestry of new fields.
 * @param discardLifetime - Clear comparison keys and marks at a replaced fixed slot.
 */
export function editTuple(
  array: Field,
  operation: ArrayEdit,
  index: number,
  previousCount: number,
  context: WriteContext,
  discardLifetime: (slotId: number) => void,
): void {
  const { slot, template } = array;
  const origins: (number | undefined)[] = Array.from(
    { length: previousCount },
    (_, position) => position,
  );
  if (operation.kind === 'remove') origins.splice(index, 1);
  else origins.splice(index, 0, undefined);
  const previous = arraySlots(slot);
  const oldRaw = Array.isArray(slot.raw) ? slot.raw : [];
  const fixed = template.prefixItems?.length ?? 0;
  const items = new Map<string, Slot>();
  const raw: Value[] = [];
  const childContext = { ...context, before: new Map() };
  for (
    let position = 0;
    position < Math.max(fixed, origins.length);
    position++
  ) {
    const name = String(position);
    const from = origins[position];
    const old = from === undefined ? undefined : previous.get(String(from));
    const destination = arrayItemTemplate(template, position);
    const existing = position < fixed ? previous.get(name) : undefined;
    if (existing && position >= previousCount && position >= origins.length) {
      items.set(name, existing);
      continue;
    }
    if (
      destination &&
      old &&
      from !== undefined &&
      arrayItemTemplate(template, from) === destination
    ) {
      items.set(name, old);
      continue;
    }
    const value =
      from !== undefined
        ? old
          ? keptSource(old, true)
          : oldRaw[from]
        : position === index && operation.kind !== 'remove'
          ? operation.value
          : undefined;
    if (!destination) {
      raw[position] = value;
      continue;
    }
    const anchor: Slot | undefined = existing && {
      id: existing.id,
      instance: context.allocate(),
      raw: undefined,
      children: new Map(),
      lineage: context.lineage,
    };
    if (existing) discardLifetime(existing.id);
    const child = createSlot(
      destination,
      context.allocate,
      context.lineage,
      anchor,
    );
    writeSource(child, destination, { path: '', value }, childContext);
    items.set(name, child);
  }
  if (context.supplied && !context.supplied.has(slot))
    context.supplied.set(slot, 'descendant');
  replaceOwnSource(slot, raw, origins.length);
  if (slot.itemChildren) slot.itemChildren = items;
  else slot.children = items;
}
