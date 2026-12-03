import { CHARGE_BUDGET } from '../chargeBudget';
import { createLineage } from '../createLineage';
import { createSlot } from '../createSlot';
import { fieldBudgetPath } from '../fieldBudgetPath';
import { isRecord } from '../isRecord';
import { listFields } from '../listFields';
import type { Projection } from '../project';
import type { SolveContext, SolveRegisters, Solved } from '../solve';
import { solveLayout } from '../solveLayout';
import {
  type MaterializationRequest,
  chargeMaterialization,
} from '../solveLayout/chargeMaterialization';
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
import { openProjectedBranches } from './solveOccurrenceLayout/openProjectedBranches';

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
): Solved {
  const replacements = new Map<number, number>();
  const expansions = new Map<number, number>();
  const registers: SolveRegisters = {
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
    const result = solveLayout(
      template,
      root,
      solveContext,
      allocate,
      lineage,
      counts,
      expansions,
      registers,
    );
    if (result.error) return result;
    const fields = listFields(template, root);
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
    const pending: Field[] = [];
    const demands: (MaterializationRequest & { field: Field })[] = [];
    for (const field of fields) {
      const { path, slot, parent } = field;
      const { bySlot, closingChildren, closingOutputs } = result.projection;
      const reading = bySlot.get(slot.id) ?? closingChildren.get(slot.id);
      if (
        !('pendingChildren' in slot) ||
        (reading?.strategy !== 'branch' && !closingOutputs.has(slot.id))
      )
        continue;
      const demand = result.projection.shapeDemands.get(slot.id);
      const supplied = isRecord(slot.raw) || Array.isArray(slot.raw);
      if (!supplied && !demand) continue;
      pending.push(field);
      if (!supplied && demand)
        demands.push({
          field,
          owner: parent ?? field,
          declaration: demand.declaration,
          materialized: {
            path,
            address: fieldBudgetPath(field),
            schemaPath: demand.schemaPath,
          },
        });
    }
    if (pending.length === 0) return result;
    const charge = chargeMaterialization(demands, counts, lineage);
    if (charge.error) return { ...result, error: charge.error };
    if (demands.length)
      context.trace?.({
        kind: 'materialize',
        paths: demands.map(({ materialized }) => materialized.path),
      });
    const charged = new Map(
      Array.from(charge.accepted, ([request, spent]) => [
        request.field,
        spent.lineage,
      ]),
    );
    for (const field of pending) {
      const { slot, template, parent } = field;
      const birth =
        charged.get(field) ?? createLineage([slot.lineage, lineage]);
      if (charged.has(field)) slot.lineage = birth;
      const ancestors = new Set<string>();
      for (let owner = parent; owner; owner = owner.parent) {
        const key = owner.template.recursionKey;
        if (key !== undefined) ancestors.add(key);
      }
      createSlot(template, allocate, birth, slot, ancestors);
    }
  }
}
