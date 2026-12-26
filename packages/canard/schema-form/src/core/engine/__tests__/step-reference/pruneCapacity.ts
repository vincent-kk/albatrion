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
    // decisions.md: “The length of an array is the array's”.
    // Solve's temporary slots carry no membership; fixed schema reservations remain.
    const capacity = Math.max(
      field.slot.itemCount ?? 0,
      field.template.prefixItems?.length ?? 0,
    );
    const items = arraySlots(field.slot);
    for (const name of items.keys())
      if (Number(name) >= capacity) items.delete(name);
  }
}
