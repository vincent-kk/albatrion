import { isClosedRegion } from '../../../../structures/state/utils/address/isClosedRegion';
import { ARRAY, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';
import { expandPropertyRegion } from '../../utils/instances/expandPropertyRegion';
import { restartField } from '../../utils/instances/restartField';
import { endOtherTwins } from './revealScope/endOtherTwins';
import { pickInitialTwin } from './revealScope/pickInitialTwin';
import { isAdmitted } from './structure/relive/isAdmitted';
import { measureReach } from './structure/measureReach';
import { standsInRecursion } from '../../utils/lifetimes/standsInRecursion';
import { recordFlip } from '../../utils/lifetimes/recordFlip';

/**
 * Show every field of a loaded subtree that no fragment has to be chosen for, so its conditions first read the loaded
 * data as it stands, before any default and whether or not a field will stay visible. Every field starts over: its rules have observed nothing. The
 * first layout step then hides what the conditions exclude. A field past the depth limit is left to that step, because its
 * conditions may keep it closed.
 * @param state - The state after the data was stored; lists the fields as entering, and for the layout step where
 *   something but the data decides which of them stay.
 * @param id - The root of the subtree, at any of the occurrences of its address.
 * @param shown - The occurrence that shows the root already, because the conditions around it stay as they are.
 */
export function revealScope(state: State, id: number, shown?: number): void {
  if (state.kind[id] === VIRTUAL) return void state.work.layoutQueue.add(id);
  const field = shown ?? pickInitialTwin(state, id);
  if (
    field === undefined ||
    (state.depth[field] > RECURSION_DEPTH_LIMIT &&
      standsInRecursion(state, field)) ||
    (state.stored[state.slot[field]] === undefined &&
      isClosedRegion(state, field))
  ) {
    endOtherTwins(state, id, field);
    return void state.work.layoutQueue.add(id);
  }
  expandPropertyRegion(state, field);
  if (!state.live[field]) recordFlip(state, field, true);
  endOtherTwins(state, id, field);
  state.work.layoutQueue.add(id);
  if (!restartField(state, field)) return;
  if (state.kind[field] === ARRAY)
    for (const item of state.items[field]!) revealChild(state, field, item);
  const map = state.contentMap[field];
  for (const child of state.contentTemplate[field].children[state.contentLocal[field]])
    if (state.slot[map[child]] === map[child])
      revealChild(state, field, map[child]);
}
/** Reveal a child its parent's source admits; any other one follows its parent in the layout step. */
function revealChild(state: State, parent: number, child: number): void {
  if (
    state.pos[state.slot[child]] < measureReach(state, parent) &&
    isAdmitted(state, parent, child)
  )
    revealScope(state, child);
  else state.work.layoutQueue.add(child);
}
