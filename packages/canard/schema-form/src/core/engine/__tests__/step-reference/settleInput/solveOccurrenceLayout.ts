import { createSlot } from '../createSlot';
import { isRecord } from '../isRecord';
import { listFields } from '../listFields';
import type { SolveContext, SolveRegisters, Solved } from '../solve';
import { solveLayout } from '../solveLayout';
import { chargeMaterialization } from '../solveLayout/chargeMaterialization';
import type { Lineage, Slot, Template } from '../types';
import { switchItemFold } from './solveOccurrenceLayout/switchItemFold';

/**
 * Admit recursive descendants or restore an item's newly selected candidate source.
 * @param template - Compiled form containing a back edge or several item folds.
 * @param root - Operation-owned slot tree.
 * @param context - Inputs shared by the entire Solve.
 * @param allocate - Stable allocator for newly demanded slots.
 * @param lineage - Reaction counts inherited by shape created during this Solve.
 * @param counts - Charges carried for the whole settlement.
 * @param suppliedFolds - Slot identities receiving input in the step being solved.
 * @returns Settled shape or the first exhausted expansion.
 */
export function solveOccurrenceLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
  counts: Map<string, number>,
  suppliedFolds = new WeakSet<Slot>(),
): Solved {
  const expansions = new Map<number, number>();
  const registers: SolveRegisters = {
    loopBudget: new Map(),
    tupleEvaluations: new Map(),
  };
  for (;;) {
    const result = solveLayout(
      template,
      root,
      context,
      allocate,
      lineage,
      counts,
      expansions,
      registers,
    );
    if (result.error) return result;
    const fields = listFields(template, root);
    const switched = fields.filter((field) =>
      switchItemFold(
        field,
        result.projection.bySlot.get(field.slot.id),
        allocate,
        lineage,
        suppliedFolds,
      ),
    );
    if (switched.length > 0) continue;
    let hasExpanded = false;
    for (const field of fields) {
      const { path, slot, parent } = field;
      if (
        !('pendingChildren' in slot) ||
        !result.projection.bySlot.get(slot.id)?.isLive
      )
        continue;
      const demand = result.projection.shapeDemands.get(slot.id);
      const supplied = isRecord(slot.raw) || Array.isArray(slot.raw);
      if (!supplied && !demand) continue;
      if (!supplied && demand) {
        const charged = chargeMaterialization(
          parent ?? field,
          path,
          demand,
          counts,
          lineage,
        );
        if (charged.error) return { ...result, error: charged.error };
        slot.lineage = charged.lineage;
      }
      createSlot(field.template, allocate, slot.lineage, slot);
      hasExpanded = true;
    }
    if (!hasExpanded) return result;
  }
}
