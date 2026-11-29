import { createSlot } from './createSlot';
import { isRecord } from './isRecord';
import { listFields } from './listFields';
import type { SolveContext, Solved } from './solve';
import { solveLayout } from './solveLayout';
import { switchItemFold } from './switchItemFold';
import type { Lineage, Slot, Template } from './types';

/**
 * Admit recursive descendants or restore an item's newly selected candidate source.
 * @param template - Compiled form containing a back edge or several item folds.
 * @param root - Operation-owned slot tree.
 * @param context - Inputs shared by the entire Solve.
 * @param allocate - Stable allocator for newly demanded slots.
 * @param lineage - Reaction counts inherited by shape created during this Solve.
 * @returns Settled shape or the first exhausted expansion.
 */
export function solveOccurrenceLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
): Solved {
  for (let expansions = 0; ; expansions++) {
    const result = solveLayout(template, root, context, allocate, lineage);
    if (result.error) return result;
    const fields = listFields(template, root);
    const switched = fields.filter((field) =>
      switchItemFold(
        field,
        result.projection.readings.get(field.path),
        allocate,
        lineage,
      ),
    );
    const pending = switched.length
      ? []
      : fields.filter((field) => {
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
    if (!pending.length && !switched.length) return result;
    if (expansions === 50)
      return {
        ...result,
        error: {
          kind: 'solve',
          members: [...pending, ...switched].map(
            ({ path, slot, template }) => ({
              path,
              instance: slot.instance,
              declaration: template.order,
            }),
          ),
        },
      };
    for (const { template, slot } of pending)
      createSlot(template, allocate, lineage, slot);
  }
}
