import { solveOccurrenceLayout } from './settleInput/solveOccurrenceLayout';
import type { SolveContext, SolveRegisters, Solved } from './solve';
import type { BudgetLedger, Lineage, Slot, Template } from './types';

/**
 * Solve a source layout with caller-supplied capacity charges and registers.
 * @param template - Form declarations.
 * @param root - Working sources and provisional capacity.
 * @param context - Fixed memory and input facts for this Solve.
 * @param allocate - Supplies identities in layout preorder.
 * @param lineage - Effective write ancestry.
 * @param counts - Settlement ledger for recursive materialization.
 * @param expansions - Extent charges already spent by each array occurrence.
 * @param registers - Loop and tuple evaluations for this Solve.
 * @returns Settled layout or the first exhausted budget.
 */
export function solveLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
  counts: BudgetLedger,
  expansions = new Map<number, number>(),
  registers: SolveRegisters = {
    loopBudget: new Map(),
    tupleEvaluations: new Map(),
  },
): Solved {
  return solveOccurrenceLayout(
    template,
    root,
    context,
    allocate,
    lineage,
    counts,
    new WeakMap(),
    new WeakMap(),
    undefined,
    undefined,
    { expansions, registers },
  );
}
