import { append } from '../../append';
import { fieldBudgetPath } from '../../fieldBudgetPath';
import type { Projection } from '../../project';
import type { ArrayExpansion } from '../../solveLayout/readArrayExpansions';
import type { Field } from '../../types';
import type { FrontierPlace } from './frontierPlace';
import { pendingRecursiveProperty } from './pendingRecursiveProperty';

/**
 * Gather all current recursive demands before changing the layout or ledger.
 * @param root - Root of the completed candidate bindings.
 * @param projection - Solved authority for recursive property admission.
 * @param pending - Pending extents of arrays with declaration-demanded items.
 * @returns Property and item places in their prospective layout preorder.
 */
export function readMaterializationFrontier(
  root: Field,
  projection: Projection,
  pending: readonly ArrayExpansion[],
): FrontierPlace[] {
  const places: FrontierPlace[] = [];
  const arrays = new Map(
    pending.map((expansion) => [expansion.field, expansion]),
  );
  visit(root);
  return places;

  /**
   * Visit installed children before adding new trailing positions of their array.
   * @param field - Next owner in the existing layout.
   */
  function visit(field: Field): void {
    const property = pendingRecursiveProperty(field, projection);
    if (property) places.push(property);
    for (const child of field.children) visit(child);
    const expansion = arrays.get(field);
    if (expansion)
      for (const item of pendingRecursiveItems(expansion)) places.push(item);
  }
}

/**
 * Propose one materialization charge per new position in an expanding array.
 * @param expansion - Extent about to expose declaration-demanded items.
 * @returns The pending items in numeric order.
 */
function pendingRecursiveItems(expansion: ArrayExpansion): FrontierPlace[] {
  const { field, slots, extent, demand } = expansion;
  if (!demand) return [];
  const address = fieldBudgetPath(field);
  return Array.from({ length: extent - slots.size }, (_, offset) => {
    const index = slots.size + offset;
    return {
      kind: 'item',
      expansion,
      index,
      request: {
        owner: field,
        declaration: demand.declaration,
        materialized: {
          path: append(field.path, String(index)),
          address: [...address, index],
          schemaPath: demand.schemaPath,
        },
      },
    };
  });
}
