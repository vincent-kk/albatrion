import { arraySlots } from './arraySlots';
import { isArrayTemplate } from './isArrayTemplate';
import type { Field } from './types';

/**
 * Retire provisional item slots that the source shape did not retain.
 * @param fields - Addressed form after source and commit updates.
 */
export function pruneCapacity(fields: Field[]): void {
  for (const field of fields) {
    if (!isArrayTemplate(field.template)) continue;
    const retained = Math.max(
      field.slot.itemCount ?? 0,
      field.slot.retainedItemCount ?? 0,
      field.template.prefixItems?.length ?? 0,
    );
    const items = arraySlots(field.slot);
    for (const [name, slot] of items)
      if (Number(name) >= retained && !slot.isRetainedItem) items.delete(name);
  }
}
