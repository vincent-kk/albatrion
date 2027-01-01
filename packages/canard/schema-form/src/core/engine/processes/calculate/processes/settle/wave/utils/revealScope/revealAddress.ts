import { isClosedRegion } from '../../../../../structures/state/utils/address/isClosedRegion';
import { ARRAY, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../../constants/structureLimit';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { restartField } from '../../../utils/instances/restartField';
import { endOtherTwins } from './endOtherTwins';
import { pickInitialTwin } from './pickInitialTwin';
import { isAdmitted } from '../structure/relive/isAdmitted';
import { measureReach } from '../structure/measureReach';
import { standsInRecursion } from '../../../utils/lifetimes/standsInRecursion';
import { recordFlip } from '../../../utils/lifetimes/recordFlip';

/**
 * Show one address of a loaded subtree and what the loaded data admits below it (`revealScope`). What it does not admit leaves at
 * once: a child from before the load would tell the first conditions a value the data does not have.
 * @param state - The state after the data was stored; keeps how far the data reaches below each container.
 * @param id - Any occurrence of the address.
 */
export function revealAddress(state: State, id: number): void {
  if (state.kind[id] === VIRTUAL) return void state.work.layoutQueue.add(id);
  const field = pickInitialTwin(state, id);
  if (
    field === undefined ||
    (state.depth[field] > RECURSION_DEPTH_LIMIT &&
      standsInRecursion(state, field)) ||
    (state.stored[state.slot[field]] === undefined &&
      isClosedRegion(state, field))
  ) {
    if (state.selectionAt[id]) endOtherTwins(state, id, field);
    return void state.work.layoutQueue.add(id);
  }
  expandPropertyRegion(state, field);
  if (!state.live[field]) recordFlip(state, field, true);
  // An address of one type has nothing else that shows it.
  if (state.selectionAt[id]) endOtherTwins(state, id, field);
  state.work.layoutQueue.add(id);
  if (!restartField(state, field)) return;
  const reach = measureReach(state, field);
  state.work.reaches.set(field, reach);
  if (state.kind[field] === ARRAY)
    for (const item of state.items[field]!) revealChild(state, field, reach, item);
  const map = state.contentMap[field];
  for (const child of state.contentTemplate[field].children[state.contentLocal[field]])
    if (state.slot[map[child]] === map[child])
      revealChild(state, field, reach, map[child]);
}
/** Reveal a child its parent's source admits. Any other one ends now and is decided again in the layout step. */
function revealChild(
  state: State,
  parent: number,
  reach: number,
  child: number,
): void {
  if (state.pos[state.slot[child]] < reach && isAdmitted(state, parent, child))
    return revealAddress(state, child);
  if (state.selectionAt[child] || state.live[child])
    endOtherTwins(state, child, undefined);
  state.work.layoutQueue.add(child);
}
