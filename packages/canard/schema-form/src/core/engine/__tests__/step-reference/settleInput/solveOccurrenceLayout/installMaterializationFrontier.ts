import { createLineage } from '../../createLineage';
import { createSlot } from '../../createSlot';
import { chargeMaterialization } from '../../solveLayout/chargeMaterialization';
import type { TraceListener } from '../../traceTypes';
import type { BudgetLedger, Field, Lineage, Result } from '../../types';
import type { FrontierPlace } from './frontierPlace';

/**
 * Charge the complete recursive layer before installing any of its members.
 * @param places - All current property and item demands in layout preorder.
 * @param counts - Settlement ledger containing only completed earlier layers.
 * @param lineage - Effective write ancestry of this Solve.
 * @param allocate - Supplies identities in layout preorder.
 * @param trace - Optional observer of successful materializations.
 * @returns Error when no member of the layer could be installed.
 */
export function installMaterializationFrontier(
  places: readonly FrontierPlace[],
  counts: BudgetLedger,
  lineage: Lineage,
  allocate: () => number,
  trace: TraceListener | undefined,
): Result['error'] {
  const requests = places.flatMap(({ request }) => (request ? [request] : []));
  const charge = chargeMaterialization(requests, counts, lineage);
  if (charge.error) return charge.error;
  if (requests.length > 0)
    trace?.({
      kind: 'materialize',
      paths: requests.map(({ materialized }) => materialized.path),
    });
  for (const place of places) {
    const spent = place.request && charge.accepted.get(place.request);
    if (place.kind === 'item') {
      if (!spent) throw new Error('Recursive item has no admitted lineage');
      const { expansion, index } = place;
      expansion.slots.set(
        String(index),
        createSlot(expansion.items, allocate, spent.lineage),
      );
    } else {
      const { slot } = place.field;
      const birth = spent?.lineage ?? createLineage([slot.lineage, lineage]);
      if (spent) slot.lineage = birth;
      createSlot(
        place.field.template,
        allocate,
        birth,
        slot,
        ancestorShapes(place.field),
      );
    }
  }
  return undefined;
}

/**
 * Collect recursive shapes already on the chain above a pending property.
 * @param field - Property whose reserved slot is being materialized.
 * @returns Ancestor template keys for subsequent recursion detection.
 */
function ancestorShapes(field: Field): ReadonlySet<string> {
  const ancestors = new Set<string>();
  for (let owner = field.parent; owner; owner = owner.parent) {
    const key = owner.template.recursionKey;
    if (key !== undefined) ancestors.add(key);
  }
  return ancestors;
}
