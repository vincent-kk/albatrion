import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
} from '../../../graph/types/selection';
import { orderApplied } from './orderApplied';
import type { StandingReader } from './relateStandings';

/**
 * Read which contributions apply at an address: the ones whose guards hold. The `active` conditions they state for the field
 * decide its liveness apart (`Graph.ownGate`).
 * @param plan - The address's bound contributions.
 * @param holds - Tells whether a guard holds.
 * @param read - Reads where a root declaration of the template stands at the place.
 * @returns The selected contributions in their orders at the place.
 */
export function collectApplied(
  plan: SelectionPlan,
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
): AppliedContributions {
  const { contributions, placeOrder } = plan;
  const indices: number[] = [];
  for (let index = 0; index < contributions.length; index++)
    if (contributions[index].guards.every(holds)) indices.push(index);
  if (placeOrder) return orderApplied(plan, placeOrder, indices, read);
  return {
    key: indices.join(KEY_JOIN_SEPARATOR),
    contributions: indices.map((index) => contributions[index]),
  };
}
