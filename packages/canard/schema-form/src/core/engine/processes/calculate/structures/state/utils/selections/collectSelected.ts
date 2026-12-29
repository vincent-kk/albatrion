import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
} from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { ReadDecision } from '../../types/readDecision';
import { matchesGate } from './matchesGate';
import { orderApplied } from './orderApplied';
import { readStandingAt } from './readStandingAt';

/**
 * Read which contributions the current decisions select: the ones whose guards hold. The `active` conditions they state for
 * the field decide its liveness apart (`Graph.ownGate`).
 * @param state - The current Solve, with the selector's gates settled.
 * @param id - The mounted selector occurrence.
 * @param plan - The address's bound contributions.
 * @param read - Reads the decisions, for a layout read before every condition is decided.
 * @returns The selected contributions in their orders at the place.
 */
export function collectSelected(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
  read?: ReadDecision,
): AppliedContributions {
  const instance = state.instanceMap[id];
  const holds = (guard: GateCoordinate) =>
    matchesGate(state, instance, guard, read);
  const { contributions, placeOrder } = plan;
  const indices: number[] = [];
  for (let index = 0; index < contributions.length; index++)
    if (contributions[index].guards.every(holds)) indices.push(index);
  if (placeOrder)
    return orderApplied(plan, placeOrder, indices, (occurrence) =>
      readStandingAt(state, instance, occurrence, read),
    );
  return {
    key: indices.join(KEY_JOIN_SEPARATOR),
    contributions: indices.map((index) => contributions[index]),
  };
}
