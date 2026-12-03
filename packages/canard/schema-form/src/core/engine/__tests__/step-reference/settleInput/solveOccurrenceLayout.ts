import { CHARGE_BUDGET } from '../chargeBudget';
import type { Projection } from '../project';
import type { SolveContext, SolveRegisters, Solved } from '../solve';
import { installFreeExpansions } from '../solveLayout/installFreeExpansions';
import { settleCandidateLayout } from '../solveLayout/settleCandidateLayout';
import type {
  BudgetLedger,
  Field,
  Lineage,
  Slot,
  Template,
  Value,
} from '../types';
import type { OpeningSource } from './openingSource';
import { bindCandidate } from './solveOccurrenceLayout/bindCandidate';
import type { CandidatePosition } from './solveOccurrenceLayout/candidatePosition';
import { installMaterializationFrontier } from './solveOccurrenceLayout/installMaterializationFrontier';
import { openProjectedBranches } from './solveOccurrenceLayout/openProjectedBranches';
import { readMaterializationFrontier } from './solveOccurrenceLayout/readMaterializationFrontier';

/** Counters supplied when resuming a Solve that already spent charges. */
interface SolveContinuation {
  /** Extent charges already spent by each array occurrence. */
  expansions: Map<number, number>;
  /** Loop and tuple registers already evaluated by this Solve. */
  registers: SolveRegisters;
}

/**
 * Discover admitted lifetimes and materialize their recursive descendants.
 * @param template - Compiled form defining layouts and their selection.
 * @param root - Operation-owned slot tree.
 * @param context - Inputs shared by the entire Solve.
 * @param allocate - Stable allocator for newly demanded slots.
 * @param lineage - Reaction counts inherited by shape created during this Solve.
 * @param counts - Charges carried for the whole settlement.
 * @param supplied - Portions written in the step being solved.
 * @param positions - Operation-local candidates indexed by aligned occurrence.
 * @param callerSupplied - Payload assigned by the caller before the first Solve.
 * @param openings - Operation-local storage of distributed terminal inputs.
 * @param continuation - Charges and registers from an already started Solve.
 * @returns Settled shape or the first exhausted expansion.
 */
export function solveOccurrenceLayout(
  template: Template,
  root: Slot,
  context: SolveContext,
  allocate: () => number,
  lineage: Lineage,
  counts: BudgetLedger,
  supplied: WeakMap<Slot, 'whole' | 'descendant'>,
  positions: WeakMap<Slot, CandidatePosition>,
  callerSupplied = new WeakMap<Slot, Value>(),
  openings?: Map<number, OpeningSource>,
  continuation?: SolveContinuation,
): Solved {
  const replacements = new Map<number, number>();
  const expansions = continuation?.expansions ?? new Map<number, number>();
  const registers: SolveRegisters = continuation?.registers ?? {
    loopBudget: new Map(),
    tupleEvaluations: new Map(),
  };
  const openingSources = openings && new WeakMap<Slot, Value>();
  const openBranches =
    openings && openingSources
      ? (
          fields: readonly Field[],
          projection: Projection,
          reads?: readonly string[],
        ) =>
          openProjectedBranches(
            fields,
            projection,
            allocate,
            openings,
            openingSources,
            lineage,
            reads,
          )
      : undefined;
  const solveContext =
    openingSources && context.closing
      ? {
          ...context,
          closing: { ...context.closing, openingSources },
          openLoopInputs: openBranches,
        }
      : context;
  for (;;) {
    const { fields, result, pending } = settleCandidateLayout(
      template,
      root,
      solveContext,
      expansions,
      registers,
    );
    if (result.error) return result;
    const free = pending.filter(({ demand }) => !demand);
    if (free.length > 0) {
      installFreeExpansions(fields[0], free, allocate, lineage, expansions);
      continue;
    }
    const replaced = new Set<number>();
    for (const field of fields) {
      const { slot, parent } = field;
      if (parent && replaced.has(parent.slot.id)) {
        replaced.add(slot.id);
        continue;
      }
      const reading =
        result.projection.bySlot.get(slot.id) ??
        result.projection.closingChildren.get(slot.id);
      if (!reading?.isLive && !positions.has(slot)) continue;
      let position = positions.get(slot);
      if (!position) {
        position = {
          original: slot.nodeType,
          anchor: slot.id,
          displaced: new Map(),
        };
        positions.set(slot, position);
      }
      if (
        !bindCandidate(
          field,
          reading,
          position,
          supplied,
          callerSupplied,
          allocate,
          lineage,
        )
      )
        continue;
      replaced.add(slot.id);
      const count = (replacements.get(position.anchor) ?? 0) + 1;
      if (count > CHARGE_BUDGET)
        return {
          ...result,
          error: {
            kind: 'solve',
            members: [
              {
                path: field.path,
                instance: reading?.instance ?? slot.instance,
                declaration: field.template.order,
              },
            ],
          },
        };
      replacements.set(position.anchor, count);
    }
    if (replaced.size > 0) continue;
    if (openBranches?.(fields, result.projection)) continue;
    const frontier = readMaterializationFrontier(
      fields[0],
      result.projection,
      pending,
    );
    if (frontier.length === 0)
      return { ...result, completedLoops: registers.completedLoops };
    const error = installMaterializationFrontier(
      frontier,
      counts,
      lineage,
      allocate,
      context.trace,
    );
    if (error) return { ...result, error };
    for (const { field, count } of pending)
      expansions.set(field.slot.id, count);
  }
}
