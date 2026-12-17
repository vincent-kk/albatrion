import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { State } from '../../types/state';
import type { SelectionContribution, SelectionPlan } from '../../../graph/types/selection';
import { matchesGate } from './matchesGate';

/**
 * Read which contributions the current decisions select, in total order.
 * @param state - The current Solve, with the selector's gates settled.
 * @param id - The mounted selector occurrence.
 * @param plan - The address's ordered bound contributions.
 * @param readGate - The decision at an occurrence when reading an empty member at departure.
 * @returns The selected coordinates and the contributions at them.
 */
export function collectSelected(state: State, id: number, plan: SelectionPlan, readGate?: (id: number) => unknown): [string, SelectionContribution[]] {
  const instance = state.instanceMap[id];
  const indices: number[] = [];
  const chosen: SelectionContribution[] = [];
  for (let contributionIndex = 0; contributionIndex < plan.contributions.length; contributionIndex++) {
    const contribution = plan.contributions[contributionIndex];
    if (contribution.gates.every((gate) => matchesGate(state, instance, gate, readGate))) {
      chosen.push(contribution);
      indices.push(contributionIndex);
    }
  }
  return [indices.join(KEY_JOIN_SEPARATOR), chosen];
}
