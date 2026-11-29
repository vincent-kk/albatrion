import { isArrayTemplate } from '../../isArrayTemplate';
import type { Field } from '../../types';

/**
 * Keep the container space needed by children whose own sources survived a departure.
 * @param fields - Established occurrences in parent-first order.
 * @param written - Fields where departure replaced or cleared the source.
 */
export function retainDepartureContainers(
  fields: readonly Field[],
  written: ReadonlyMap<Field, unknown>,
): void {
  const retained = new Set<Field>();
  for (let index = fields.length - 1; index >= 0; index--) {
    const field = fields[index];
    const { slot, template } = field;
    if (written.has(field)) {
      const keptChildren = field.children.filter((child) =>
        retained.has(child),
      );
      if (
        keptChildren.length > 0 &&
        (slot.raw === undefined || Array.isArray(slot.raw))
      ) {
        if (isArrayTemplate(template)) {
          slot.raw = [];
          slot.itemCount = Math.max(
            slot.itemCount ?? 0,
            ...keptChildren.map(({ name }) => Number(name) + 1),
          );
        } else if (slot.raw === undefined) slot.raw = {};
      }
    }
    if (slot.raw !== undefined) retained.add(field);
  }
}
