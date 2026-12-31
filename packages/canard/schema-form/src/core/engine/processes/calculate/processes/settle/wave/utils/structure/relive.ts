import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../structures/state/types/occurrenceTable';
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
  const isOn = isLiveAt(state, id);
  const isOpened = isOn && expandPropertyRegion(state, id);
  if (isOpened) {
    if (state.stored.length > RECURSION_GROWTH_START)
      countOpened(state, id, step.isInput);
    extendSnapshot(state, state.contentMap[id], 1);
    // The conditions of its fields are decided first. One that would only seem to show could open the next level.
    touchChildren(state, id);
  }
  if (
    state.kind[id] === ARRAY &&
    (isOn !== state.live[id] || state.work.overlongLists.has(id))
  )
    alignRows(state, id, isOn);
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const twins = graph.twinsAfter[local];
  const layout = state.contentTemplate[id];
  const at = state.contentLocal[id];
  const below = state.contentMap[id];
  if (isOn === state.live[id]) return reliveAll(state, map, twins, step);
  recordFlip(state, id, isOn);
  step.flips.push(id);
  if (state.kind[id] === OBJECT) {
    const written = isOn && state.work.parkedValues.get(state.slot[id]);
    if (written) parkPortions(state, id, written, step.isInput);
  }
  reliveAll(state, map, twins, step);
  if (state.kind[id] === LEAF)
    return isOn ? undefined : setLeaf(state, id, undefined, true);
  if (!isOn && !isOutputRead(state, id)) {
    journalWrite(state, 'solved', id);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (state.kind[id] === ARRAY)
    for (const item of state.items[id]!) relive(state, item, step);
  if (!isOpened) reliveAll(state, below, layout.children[at], step);
  reliveAll(state, below, layout.groups[at], step);
}

/** Decide the fields of one instance, given by their places in its template. */
function reliveAll(
  state: State,
  map: InstanceMap,
  locals: readonly number[] | null | undefined,
  step: LayoutStep,
): void {
  if (!locals) return;
  for (const local of locals) relive(state, map[local], step);
}
