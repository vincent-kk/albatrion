import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { reliveSelectedFlags } from '../../../utils/selections/reliveSelectedFlags';
import { parkPortions } from '../entry/parkPortions';
import { isLiveAt } from './isLiveAt';
import { recordFlip } from './relive/recordFlip';
import { reliveGroup } from './relive/reliveGroup';
import { waitsForList } from './waitsForList';

/**
 * Decide whether a field is live and carry a change to its subtree. A field that leaves reads as absent and keeps its
 * source; one that appears reads nothing until `grantEntries` supplies it. The children follow at once, except those the
 * conditions of this step could not read (`readExtent`) and the rows of a list without its new value (`waitsForList`).
 * @param state - The state in the layout step; journals liveness.
 * @param id - A field whose parent's liveness is settled.
 * @param flips - Gains every field whose liveness changed, a parent before its children.
 * @throws BudgetError when the form grows past the structure limit.
 */
export function relive(
  state: State,
  id: number,
  flips: number[],
): void {
  if (state.kind[id] === VIRTUAL) return reliveGroup(state, id);
  const on = isLiveAt(state, id);
  const isOpened = on && expandPropertyRegion(state, id);
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const reliveTwins = () => {
    for (const twin of graph.twinsAfter[local] ?? [])
      relive(state, map[twin], flips);
  };
  const reliveAll = (locals: readonly number[] | null) => {
    for (const child of locals ?? [])
      relive(state, map[child], flips);
  };
  if (on === state.live[id]) {
    if (isOpened) reliveAll(graph.children[local]);
    return reliveTwins();
  }
  recordFlip(state, id, on);
  flips.push(id);
  if (state.kind[id] === OBJECT) {
    const written = on && state.work.parked.get(state.slot[id]);
    if (written) parkPortions(state, id, written);
  }
  if (graph.flagNames) reliveSelectedFlags(state, id, on);
  reliveTwins();
  if (state.kind[id] === LEAF)
    return on ? undefined : setLeaf(state, id, undefined);
  if (!on && !graph.produced[local]) {
    journalWrite(state, 'solved', id);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (state.kind[id] === ARRAY)
    for (const item of state.items[id]!)
      if (on && waitsForList(state, item)) state.work.layoutQueue.add(item);
      else relive(state, item, flips);
  reliveAll(graph.children[local]);
  reliveAll(graph.groups[local]);
}
