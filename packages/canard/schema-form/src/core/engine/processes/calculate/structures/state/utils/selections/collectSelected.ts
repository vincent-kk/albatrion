import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { FormReading } from '../../types/formReading';
import type { SelectionContribution, SelectionPlan } from '../../../graph/types/selection';
import { matchesGate } from './matchesGate';

/**
 * Read which contributions the current decisions select, in total order: the ones whose guards
 * hold. The `active` conditions they state for the field decide its liveness apart (`Graph.ownGate`).
 * @param state - The current Solve, with the selector's gates settled.
 * @param id - The mounted selector occurrence.
 * @param plan - The address's ordered bound contributions.
 * @param undecided - Conditions whose decision does not count, for a layout read before they are decided.
 * @returns The selected coordinates and the contributions at them.
 */
export function collectSelected(
  state: FormReading,
  id: number,
  plan: SelectionPlan,
  undecided?: ReadonlySet<number>,
): [string, SelectionContribution[]] {
  const instance = state.instanceMap[id];
  const indices: number[] = [];
  const chosen: SelectionContribution[] = [];
  for (let contributionIndex = 0; contributionIndex < plan.contributions.length; contributionIndex++) {
    const contribution = plan.contributions[contributionIndex];
    if (
      contribution.guards.every(
        (gate) =>
          !undecided?.has(instance[gate.occurrence]) &&
          matchesGate(state, instance, gate),
      )
    ) {
      chosen.push(contribution);
      indices.push(contributionIndex);
    }
  }
  return [indices.join(KEY_JOIN_SEPARATOR), chosen];
}
