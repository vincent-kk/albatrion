import { isArray } from '@winglet/common-utils/filter';

import { fieldBudgetPath } from '../../fieldBudgetPath';
import { isRecord } from '../../isRecord';
import type { Projection } from '../../project';
import type { Field } from '../../types';
import type { FrontierPlace } from './frontierPlace';

/**
 * Read a recursive property currently demanded by supplied data or a declaration.
 * @param field - Reserved or already expanded field of the current layout.
 * @param projection - Completed field readings and authority for materialization.
 * @returns The proposed expansion and, when applicable, its charge.
 */
export function pendingRecursiveProperty(
  field: Field,
  projection: Projection,
): FrontierPlace | undefined {
  const { path, slot, parent } = field;
  const { bySlot, closingChildren, closingOutputs, shapeDemands } = projection;
  const reading = bySlot.get(slot.id) ?? closingChildren.get(slot.id);
  if (
    !('pendingChildren' in slot) ||
    (reading?.strategy !== 'branch' && !closingOutputs.has(slot.id))
  )
    return undefined;
  if (isRecord(slot.raw) || isArray(slot.raw))
    return { kind: 'property', field };
  const demand = shapeDemands.get(slot.id);
  if (!demand) return undefined;
  return {
    kind: 'property',
    field,
    request: {
      owner: parent ?? field,
      declaration: demand.declaration,
      materialized: {
        path,
        address: fieldBudgetPath(field),
        schemaPath: demand.schemaPath,
      },
    },
  };
}
