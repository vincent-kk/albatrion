import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { FormReading } from '../../types/formReading';
import type { GateCoordinate, SelectionContribution, SelectionPlan } from '../../../graph/types/selection';
import { compareWays } from './compareWays';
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
  const { contributions, placeOrder } = plan;
  const indices: number[] = [];
  for (let index = 0; index < contributions.length; index++)
    if (contributions[index].guards.every(holds)) indices.push(index);
  if (placeOrder) {
    const { roots, pairs } = placeOrder;
    const readWay = (position: number) => ({ root: roots[position], position });
    indices.sort((left, right) =>
      compareWays(readWay(left), readWay(right), pairs, holds),
    );
  }
  return [
    indices.join(KEY_JOIN_SEPARATOR),
    indices.map((index) => contributions[index]),
  ];
}
