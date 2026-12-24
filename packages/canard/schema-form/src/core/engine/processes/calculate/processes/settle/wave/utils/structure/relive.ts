import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { touchKeyReaders } from '../../../utils/install/touchKeyReaders';
import { touchUnownedReaders } from '../../../utils/install/touchUnownedReaders';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueRawReaders } from '../../../utils/selections/enqueueRawReaders';
import { reliveSelectedFlags } from '../../../utils/selections/reliveSelectedFlags';
import { isLiveAt } from './relive/isLiveAt';
import { recordFlip } from './relive/recordFlip';
import { reliveGroup } from './relive/reliveGroup';

/**
 * Decide whether a field is live and carry a change to its subtree. A field that leaves reads as absent and keeps its
 * source; one that appears reads nothing until `grantEntries` supplies it. A named child follows its parent at once,
 * the items of an array that appears wait for the next layout step.
 * @param state - The state in the layout step; journals liveness.
 * @param id - A field whose parent's liveness is settled.
 * @param flips - Gains every field whose liveness changed, a parent before its children.
 * @throws BudgetError when the form grows past the structure limit.
 */
export function relive(state: State, id: number, flips: number[]): void {
  if (state.kind[id] === VIRTUAL) return reliveGroup(state, id);
  const on = isLiveAt(
    state,
    state.template[id],
    state.local[id],
    state.instanceMap[id],
    state.parent[id],
  );
  const isOpened = on && expandPropertyRegion(state, id);
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const reliveAll = (locals: readonly number[] | null) => {
    for (const child of locals ?? []) relive(state, map[child], flips);
  };
  if (on === state.live[id]) {
    if (isOpened) reliveAll(graph.children[local]);
    return reliveAll(graph.twinsAfter[local]);
  }
  recordFlip(state, id, on);
  flips.push(id);
  if (state.kind[id] === OBJECT) turnOwnKeys(state, id, on);
  if (graph.flagNames) reliveSelectedFlags(state, id, on);
  if (graph.rawReaders) enqueueRawReaders(state, state.slot[id]);
  reliveAll(graph.twinsAfter[local]);
  if (state.kind[id] === LEAF)
    return on ? undefined : setLeaf(state, id, undefined);
  if (!on && !graph.produced[local]) {
    journalWrite(state, state.solved, id, state.solved[id]);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (state.kind[id] === ARRAY)
    for (const item of state.items[id]!)
      if (on) state.work.layoutQueue.add(item);
      else relive(state, item, flips);
  reliveAll(graph.children[local]);
  reliveAll(graph.groups[local]);
}
/** Queue the expressions that read an undeclared key of an object, which shows with the object and leaves with it. */
function turnOwnKeys(state: State, id: number, on: boolean): void {
  const record = state.stored[state.slot[id]];
  if (!state.graph.readsUnowned) return;
  const [before, after] = on ? [undefined, record] : [record, undefined];
  // A record still stored as it was loaded holds the portions of the fields too, which their own changes announce.
  const touch = state.ownRecords.has(Object(record))
    ? touchUnownedReaders
    : touchKeyReaders;
  touch(state, id, before, after);
}
