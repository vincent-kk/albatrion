import { isArrayTemplate } from '../../isArrayTemplate';
import { selectedContainer } from '../../selectedContainer';
import type { Field, Reading } from '../../types';

/**
 * Keep the container space needed by children whose own sources survived a departure.
 * @param fields - Established occurrences in parent-first order.
 * @param written - Fields where departure replaced or cleared the source.
 * @param start - Readings of the departing kind before the operation.
 */
export function retainDepartureContainers(
  fields: readonly Field[],
  written: ReadonlyMap<Field, unknown>,
  start: ReadonlyMap<number, Reading>,
): void {
  const retained = new Set<Field>();
  for (let index = fields.length - 1; index >= 0; index--) {
    const field = fields[index];
    const { slot, template } = field;
    if (written.has(field)) {
      const kind = selectedContainer(start.get(slot.instance)?.types);
      const items =
        Array.isArray(slot.raw) ||
        (!slot.itemChildren && isArrayTemplate(template)) ||
        (slot.raw === undefined && kind === 'array');
      for (const child of field.children) {
        if (!retained.has(child)) continue;
        if (items && child.itemIndex !== undefined) {
          if (slot.raw !== undefined && !Array.isArray(slot.raw)) continue;
          slot.raw ??= [];
          slot.itemCount = Math.max(slot.itemCount ?? 0, child.itemIndex + 1);
        } else if (
          !items &&
          child.itemIndex === undefined &&
          slot.raw === undefined
        ) {
          const object = {};
          slot.raw = object;
          if (slot.itemChildren) slot.objectSource = object;
        }
      }
    }
    if (slot.raw !== undefined) retained.add(field);
  }
}
