import { OutsideReferenceError } from './OutsideReferenceError';
import { createSlot } from './createSlot';
import { listFields } from './listFields';
import { solve } from './solve';
import type { SolveContext, Solved } from './solve';
import type { Lineage, Slot, Template } from './types';

/**
 * Give arrays supplied by formulas enough slots for their item declarations.
 * @param template - Form's static declarations.
 * @param root - Operation-owned sources and any provisional item capacity.
 * @param context - Snapshot inputs held for the whole Solve.
 * @param allocate - Stable allocator used in canonical path order.
 * @param lineage - Effective reaction counts that led to this Solve.
 * @returns Final observation with enough slots for every computed array.
 */
export function solveLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
): Solved {
  const expansions = new Map<number, number>();
  for (;;) {
    const fields = listFields(template, root);
    const result = solve(fields, context);
    if (result.error) return result;
    let hasExpanded = false;
    for (const field of fields) {
      const items = field.template.items;
      const requested = result.projection.arraySizes.get(field.slot.id) ?? 0;
      if (requested <= field.children.length) continue;
      if (!items) throw new OutsideReferenceError('prefixItems: list tail');
      const count = (expansions.get(field.slot.id) ?? 0) + 1;
      if (count > 50) {
        for (let owner = field; ; owner = owner.parent) {
          const declaration = result.projection.computed.get(owner.slot.id)?.key
            .declaration;
          if (declaration !== undefined || !owner.parent)
            return {
              ...result,
              error: {
                kind: 'solve',
                members: [
                  {
                    path: owner.path,
                    instance: owner.slot.instance,
                    declaration: declaration ?? owner.template.order,
                  },
                ],
              },
            };
        }
      }
      expansions.set(field.slot.id, count);
      for (let index = field.children.length; index < requested; index++)
        field.slot.children.set(
          String(index),
          createSlot(items, allocate, lineage),
        );
      hasExpanded = true;
    }
    if (!hasExpanded) return result;
  }
}
