import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { FormReading } from '../../types/formReading';
import type { GateCoordinate, SelectionContribution, SelectionPlan } from '../../../graph/types/selection';
import { matchesGate } from './matchesGate';

/**
 * Read which contributions the current decisions select, in total order: the ones whose guards
 * hold. The `active` conditions they state for the field decide its liveness apart (`Graph.ownGate`).
 * @param state - The current Solve, with the selector's gates settled.
 * @param id - The mounted selector occurrence.
 * @param plan - The address's ordered bound contributions.
 * @param holds - Tells whether a guard holds, for a layout read before every condition is decided.
 * @returns The selected coordinates and the contributions at them.
 */
export function collectSelected(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
  holds = (guard: GateCoordinate) =>
    matchesGate(state, state.instanceMap[id], guard),
): [string, SelectionContribution[]] {
  const indices: number[] = [];
  const chosen: SelectionContribution[] = [];
  for (let contributionIndex = 0; contributionIndex < plan.contributions.length; contributionIndex++) {
    const contribution = plan.contributions[contributionIndex];
    if (contribution.guards.every(holds)) {
      chosen.push(contribution);
      indices.push(contributionIndex);
    }
  }
  return [indices.join(KEY_JOIN_SEPARATOR), chosen];
}
