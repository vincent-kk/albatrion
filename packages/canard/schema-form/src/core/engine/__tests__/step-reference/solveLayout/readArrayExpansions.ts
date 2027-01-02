import { arraySlots } from '../arraySlots';
import { CHARGE_BUDGET } from '../chargeBudget';
import type { Solved } from '../solve';
import type { Field, MaterializationDemand, Slot, Template } from '../types';

/** Pending capacity for a repeated item declaration in the current layout. */
export interface ArrayExpansion {
  /** Array occurrence requesting additional positions. */
  field: Field;
  /** Storage map for positions of this array. */
  slots: Map<string, Slot>;
  /** Template shared by these newly requested positions. */
  items: Template;
  /** Requested total capacity after expansion. */
  extent: number;
  /** Next expansion charge, spent when the capacity is installed. */
  count: number;
  /** Selection that demands recursive items, absent for free materialization. */
  demand?: MaterializationDemand;
}

/**
 * Read all requested array extents from a completed layout.
 * @param fields - Fields in layout preorder.
 * @param result - Completed equation registers and their projection.
 * @param expansions - Spent extent charges of this Solve.
 * @returns The first exhausted supplying formula or all pending extents.
 */
export function readArrayExpansions(
  fields: readonly Field[],
  result: Solved,
  expansions: ReadonlyMap<number, number>,
): { pending: ArrayExpansion[]; error?: Solved['error'] } {
  const pending: ArrayExpansion[] = [];
  for (const field of fields) {
    const {
      slot,
      template: { items },
    } = field;
    const extent = result.projection.arraySizes.get(slot.id) ?? 0;
    const slots = arraySlots(slot);
    if (slot.isOpaque || !items || extent <= slots.size) continue;
    const count = (expansions.get(slot.id) ?? 0) + 1;
    if (count > CHARGE_BUDGET)
      return {
        pending: [],
        error: { kind: 'solve', members: [supplyingFormula(field, result)] },
      };
    pending.push({
      field,
      slots,
      items,
      extent,
      count,
      demand: repeats(field, items)
        ? result.projection.shapeDemands.get(slot.id)
        : undefined,
    });
  }
  return { pending };
}

/**
 * Read the nearest formula that supplies the exhausted array.
 * @param field - Exhausted array occurrence.
 * @param result - Completed per-occurrence computations.
 * @returns Declaration to name on exhaustion.
 */
function supplyingFormula(field: Field, result: Solved) {
  for (let owner = field; ; owner = owner.parent) {
    const declaration = result.projection.computed.get(owner.slot.id)?.key
      .declaration;
    if (declaration !== undefined || !owner.parent)
      return {
        path: owner.path,
        instance: owner.slot.instance,
        declaration: declaration ?? owner.template.order,
      };
  }
}

/**
 * Check if an item template returns to an already encountered ancestor shape.
 * @param field - Array introducing the repeated position.
 * @param items - Template of the requested item.
 * @returns Whether the item closes a recursive template path.
 */
function repeats(field: Field, items: Template): boolean {
  const key = items.recursionKey;
  if (key === undefined) return false;
  for (let owner: Field | undefined = field; owner; owner = owner.parent)
    if (key === owner.template.recursionKey) return true;
  return false;
}
