import { append } from './append';
import { arraySlots } from './arraySlots';
import { CHARGE_BUDGET } from './chargeBudget';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { fieldBudgetPath } from './fieldBudgetPath';
import { listFields } from './listFields';
import { solve } from './solve';
import type { SolveContext, SolveRegisters, Solved } from './solve';
import {
  type MaterializationRequest,
  chargeMaterialization,
} from './solveLayout/chargeMaterialization';
import type { BudgetLedger, Field, Lineage, Slot, Template } from './types';

/**
 * Give arrays supplied by formulas enough slots for their item declarations.
 * @param template - Form's static declarations.
 * @param root - Operation-owned sources and any provisional item capacity.
 * @param context - Snapshot inputs held for the whole Solve.
 * @param allocate - Stable allocator used in canonical path order.
 * @param lineage - Effective reaction counts that led to this Solve.
 * @param counts - Reaction charges held throughout this settlement.
 * @param expansions - Array expansions held throughout this Solve.
 * @param registers - Loop and tuple evaluations across this Solve's layouts.
 * @returns Final observation with enough slots for every computed array.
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
  for (;;) {
    const fields = listFields(template, root);
    const result = solve(fields, context, registers);
    if (result.needsLayout) continue;
    if (result.error) return result;
    const positions: {
      owner: Field;
      slots: Map<string, Slot>;
      name: string;
      items: Template;
    }[] = [];
    const demands: (MaterializationRequest & {
      position: (typeof positions)[number];
    })[] = [];
    for (const field of fields) {
      const items = field.template.items;
      const requested = result.projection.arraySizes.get(field.slot.id) ?? 0;
      const slots = arraySlots(field.slot);
      if (field.slot.isOpaque || !items || requested <= slots.size) continue;
      const count = (expansions.get(field.slot.id) ?? 0) + 1;
      if (count > CHARGE_BUDGET) {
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
      const demand = result.projection.shapeDemands.get(field.slot.id);
      const isRecursive = demand !== undefined && repeats(field, items);
      for (let index = slots.size; index < requested; index++) {
        const position = { owner: field, slots, name: String(index), items };
        positions.push(position);
        if (isRecursive)
          demands.push({
            position,
            owner: field,
            declaration: demand.declaration,
            materialized: {
              path: append(field.path, position.name),
              address: [...fieldBudgetPath(field), index],
              schemaPath: demand.schemaPath,
            },
          });
      }
    }
    if (positions.length === 0) return result;
    const charge = chargeMaterialization(demands, counts, lineage);
    if (charge.error) return { ...result, error: charge.error };
    if (demands.length)
      context.trace?.({
        kind: 'materialize',
        paths: demands.map(({ materialized }) => materialized.path),
      });
    const charged = new Map(
      Array.from(charge.accepted, ([request, spent]) => [
        request.position,
        spent.lineage,
      ]),
    );
    for (const position of positions)
      position.slots.set(
        position.name,
        createSlot(
          position.items,
          allocate,
          charged.get(position) ??
            createLineage([position.owner.slot.lineage, lineage]),
        ),
      );
  }
}

/**
 * Check whether a new array item returns to a template on the actual ancestor chain.
 * @param field - Expanding array occurrence.
 * @param items - Template of the newly requested item.
 * @returns Whether this materialization repeats a shape on the chain.
 */
function repeats(field: Field, items: Template): boolean {
  const key = items.recursionKey;
  if (key === undefined) return false;
  for (let owner: Field | undefined = field; owner; owner = owner.parent)
    if (key === owner.template.recursionKey) return true;
  return false;
}
