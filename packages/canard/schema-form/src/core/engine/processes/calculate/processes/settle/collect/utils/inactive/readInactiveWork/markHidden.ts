import type { State } from '../../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { type InactiveWork, markPath } from './markPath';

/**
 * Mark an address where no field shows.
 * @param state - The committed core.
 * @param id - An occurrence that is not live.
 * @param work - Gains the address, unless another type shows there.
 */
export function markHidden(state: State, id: number, work: InactiveWork): void {
  if (findLiveTwin(state, id) < 0) markPath(state, id, work);
}
