import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { readOwnKeys } from '../../../utils/install/readOwnKeys';
import { touchTwinReaders } from '../../../utils/install/touchTwinReaders';
import { touchUnownedReaders } from '../../../utils/install/touchUnownedReaders';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueRawReaders } from '../../../utils/selections/enqueueRawReaders';
import { reliveSelectedFlags } from '../../../utils/selections/reliveSelectedFlags';
import { parkPortions } from '../entry/parkPortions';
import { noteReadExtent } from './noteReadExtent';
import { isLiveAt } from './relive/isLiveAt';
import { recordFlip } from './relive/recordFlip';
import { reliveGroup } from './relive/reliveGroup';
import { waitsForList } from './relive/waitsForList';

/**
 * Decide whether a field is live and carry a change to its subtree. A field that leaves reads as absent and keeps its
 * source; one that appears reads nothing until `grantEntries` supplies it. The children follow at once, except those the
 * conditions of this step could not read (`noteReadExtent`) and the rows of a list without its new value (`waitsForList`).
 * @param state - The state in the layout step; journals liveness.
 * @param id - A field whose parent's liveness is settled.
 * @param flips - Gains every field whose liveness changed, a parent before its children.
 * @param shown - What the form those conditions read showed at the address.
 * @throws BudgetError when the form grows past the structure limit.
 */
export function relive(
  state: State,
  id: number,
  flips: number[],
  shown?: unknown,
): void {
  if (state.kind[id] === VIRTUAL) return reliveGroup(state, id);
  const on = isLiveAt(state, id);
  const isOpened = on && expandPropertyRegion(state, id);
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const reliveTwins = () => {
    for (const twin of graph.twinsAfter[local] ?? [])
      relive(state, map[twin], flips, shown);
  };
  const reliveAll = (locals: readonly number[] | null) => {
    for (const child of locals ?? [])
      relive(state, map[child], flips, readMember(shown, graph.key[child]));
  };
  if (on === state.live[id]) {
    if (isOpened) reliveAll(graph.children[local]);
    return reliveTwins();
  }
  recordFlip(state, id, on);
  flips.push(id);
  if (on) noteReadExtent(state, id, shown);
  // Below such a field nothing shows, so what conditions read below the value that showed here is gone.
  if (on && (state.kind[id] === LEAF || excludesContainer(state, id)))
    touchTwinReaders(state, id, shown, undefined);
  if (state.kind[id] === OBJECT) {
    turnOwnKeys(state, id, on);
    const written = on && state.work.parked.get(state.slot[id]);
    if (written) parkPortions(state, id, written);
  }
  if (graph.flagNames) reliveSelectedFlags(state, id, on);
  if (graph.rawReaders) enqueueRawReaders(state, state.slot[id]);
  reliveTwins();
  if (state.kind[id] === LEAF)
    return on ? undefined : setLeaf(state, id, undefined);
  if (!on && !graph.produced[local]) {
    journalWrite(state, 'solved', id);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (state.kind[id] === ARRAY)
    for (const [index, item] of state.items[id]!.entries())
      if (on && waitsForList(state, item)) state.work.layoutQueue.add(item);
      else
        relive(state, item, flips, isArray(shown) ? shown[index] : undefined);
  reliveAll(graph.children[local]);
  reliveAll(graph.groups[local]);
}
/** Read what stood under a name of a value that showed. */
function readMember(shown: unknown, name: string): unknown {
  return isPlainObject(shown) ? getOwnProperty(shown, name) : undefined;
}
/** Queue the expressions that read an undeclared key of an object, which shows with the object and leaves with it. */
function turnOwnKeys(state: State, id: number, on: boolean): void {
  const own = readOwnKeys(state, id, state.stored[state.slot[id]]);
  const [before, after] = on ? [undefined, own] : [own, undefined];
  touchUnownedReaders(state, id, before, after);
}
