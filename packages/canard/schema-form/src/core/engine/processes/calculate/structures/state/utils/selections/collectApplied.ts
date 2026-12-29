import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
} from '../../../graph/types/selection';
import { orderApplied } from './orderApplied';

/**
 * Read which contributions apply at an address: the ones whose guards hold. The `active` conditions they state for the field
 * decide its liveness apart (`Graph.ownGate`).
 * @param plan - The address's bound contributions.
 * @param holds - Tells whether a guard holds.
 * @returns The selected contributions in their orders at the place.
 */
export function collectApplied(
  plan: SelectionPlan,
  holds: (guard: GateCoordinate) => boolean,
): AppliedContributions {
  const { contributions, placeOrder } = plan;
  const indices: number[] = [];
  for (let index = 0; index < contributions.length; index++)
    if (contributions[index].guards.every(holds)) indices.push(index);
  if (placeOrder) return orderApplied(plan, placeOrder, indices, holds);
  return {
    key: indices.join(KEY_JOIN_SEPARATOR),
    contributions: indices.map((index) => contributions[index]),
  };
}
