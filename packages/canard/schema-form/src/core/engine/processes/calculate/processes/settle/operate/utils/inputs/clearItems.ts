import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { write } from './write';

/**
 * Clear a branch array: with items, one operation installs the empty list as the array's own source and every item leaves
 * with what it owns, its original included. At zero extent nothing happens.
 * @param state - The mounted state.
 * @param id - An array occurrence, live or hidden with its rows kept.
 */
export function clearItems(state: State, id: number) {
  if (readExtent(state, id) === 0) return;
  // While the rows are hidden another field of the address can show the list whole. A hidden address has none.
  const field = state.live[id] ? id : findLiveTwin(state, id);
  const isShownWhole = field >= 0 && isArray(state.stored[state.slot[id]]);
  write(state, isShownWhole ? field : id, []);
}
