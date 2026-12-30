import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { RECURSION_GROWTH_START } from '../../../constants/structureLimit';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { recordFlip } from '../../../utils/lifetimes/recordFlip';
import { isOutputRead } from '../../../utils/outputs/isOutputRead';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { parkPortions } from '../entry/parkPortions';
import { alignRows } from './alignRows';
import { extendSnapshot } from './extendSnapshot';
import { isLiveAt } from './isLiveAt';
import { countOpened } from './relive/countOpened';
import { reliveGroup } from './relive/reliveGroup';

/** What one layout step changes. */
export interface LayoutStep {
  /** Whether it is the first step of the caller's input, whose values the new declarations divide. */
  readonly isInput: boolean;
  /** The fields whose liveness changed, a parent before its children. */
  readonly flips: number[];
}

/**
 * Decide whether a field is live and carry a change to its subtree. A field that leaves reads as absent and keeps its
 * source; one that appears reads nothing until `grantEntries` supplies it. The children follow at once, except those the
 * conditions of this step could not read (`readReach`).
 * @param state - The state in the layout step; journals liveness.
 * @param id - A field whose parent's liveness is settled.
 * @param step - The step; notes every field whose liveness changed, a parent before its children.
 * @throws BudgetError when the form grows past the structure limit.
 */
export function relive(
  state: State,
  id: number,
  step: LayoutStep,
): void {
  if (state.kind[id] === VIRTUAL) return reliveGroup(state, id);
  const on = isLiveAt(state, id);
  const isOpened = on && expandPropertyRegion(state, id);
  if (isOpened) {
    if (state.stored.length > RECURSION_GROWTH_START)
      countOpened(state, id, step.isInput);
    extendSnapshot(state, state.contentMap[id], 1);
    // The conditions of its fields are decided first. One that would only seem to show could open the next level.
    touchChildren(state, id);
  }
  if (
    state.kind[id] === ARRAY &&
    (on !== state.live[id] || state.work.overlong.has(id))
  )
    alignRows(state, id, on);
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const reliveTwins = () => {
    for (const twin of graph.twinsAfter[local] ?? [])
      relive(state, map[twin], step);
  };
  const layout = state.contentTemplate[id];
  const at = state.contentLocal[id];
  const below = state.contentMap[id];
  const reliveAll = (locals: readonly number[] | null) => {
    for (const child of locals ?? [])
      relive(state, below[child], step);
  };
  if (on === state.live[id]) return reliveTwins();
  recordFlip(state, id, on);
  step.flips.push(id);
  if (state.kind[id] === OBJECT) {
    const written = on && state.work.parked.get(state.slot[id]);
    if (written) parkPortions(state, id, written, step.isInput);
  }
  reliveTwins();
  if (state.kind[id] === LEAF)
    return on ? undefined : setLeaf(state, id, undefined, true);
  if (!on && !isOutputRead(state, id)) {
    journalWrite(state, 'solved', id);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (state.kind[id] === ARRAY)
    for (const item of state.items[id]!) relive(state, item, step);
  if (!isOpened) reliveAll(layout.children[at]);
  reliveAll(layout.groups[at]);
}
