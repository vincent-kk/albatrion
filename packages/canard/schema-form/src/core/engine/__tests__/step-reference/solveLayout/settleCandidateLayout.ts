import { listFields } from '../listFields';
import { solve } from '../solve';
import type { SolveContext, SolveRegisters, Solved } from '../solve';
import type { Field, Slot, Template } from '../types';
import {
  type ArrayExpansion,
  readArrayExpansions,
} from './readArrayExpansions';

/** A settled candidate layout and the expansion it proposes. */
interface Layout {
  /** Bound occurrences in layout preorder. */
  fields: Field[];
  /** Solved projection or failure at this layout. */
  result: Solved;
  /** Extents that can be enlarged when discovery resumes. */
  pending: ArrayExpansion[];
}

/**
 * Settle the layout before inspecting any requested array extents.
 * @param template - Form's static declarations.
 * @param root - Working sources and capacity already admitted in this Solve.
 * @param context - Snapshot inputs held for the whole Solve.
 * @param expansions - Extent charges already spent by each array occurrence.
 * @param registers - Loop and tuple evaluations across this Solve's layouts.
 * @returns The settled layout, pending extents or the first exhausted budget.
 */
export function settleCandidateLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  expansions: ReadonlyMap<number, number>,
  registers: SolveRegisters,
): Layout {
  for (;;) {
    const fields = listFields(template, root);
    const result = solve(fields, context, registers);
    if (result.needsLayout) continue;
    if (result.error) return { fields, result, pending: [] };
    const { pending, error } = readArrayExpansions(fields, result, expansions);
    return { fields, result: error ? { ...result, error } : result, pending };
  }
}
