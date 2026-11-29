import { createSlot } from './createSlot';
import { isRecord } from './isRecord';
import { listFields } from './listFields';
import type { SolveContext, Solved } from './solve';
import { solveLayout } from './solveLayout';
import type { Lineage, Slot, Template } from './types';

/**
 * Admit recursive descendants only when their occurrence is needed by the solved state.
 * @param template - Compiled form containing a back edge.
 * @param root - Operation-owned slot tree.
 * @param context - Inputs shared by the entire Solve.
 * @param allocate - Stable allocator for newly demanded slots.
 * @param lineage - Reaction counts inherited by shape created during this Solve.
 * @returns Settled shape or the first exhausted expansion.
 */
export function solveRecursiveLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
): Solved {
  for (let expansions = 0; ; expansions++) {
    const result = solveLayout(template, root, context, allocate, lineage);
    if (result.error) return result;
    const pending = listFields(template, root).filter((field) => {
      if (!('pendingChildren' in field.slot)) return false;
      const { projection } = result;
      if (!projection.readings.get(field.path)?.isLive) return false;
      const input =
        projection.computed.get(field.slot.id)?.value ??
        projection.base.get(field.slot.id);
      return (
        field.template.active !== undefined ||
        !field.template.isBase ||
        isRecord(input) ||
        Array.isArray(input)
      );
    });
    if (!pending.length) return result;
    if (expansions === 50)
      return {
        ...result,
        error: {
          kind: 'solve',
          members: pending.map(({ path, slot, template }) => ({
            path,
            instance: slot.instance,
            declaration: template.order,
          })),
        },
      };
    for (const { template, slot } of pending)
      createSlot(template, allocate, lineage, slot);
  }
}
