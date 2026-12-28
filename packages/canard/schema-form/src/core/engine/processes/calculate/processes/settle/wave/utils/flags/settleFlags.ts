import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { markChanged } from '../../../utils/cells/markChanged';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { renewDecision } from '../decision/renewDecision';
import { isSelectedRule } from './isSelectedRule';

/**
 * Decide the reached presentation rules on the settled values. Nothing calculates from them, so they run once and only
 * for the form the input ends with.
 * @param state - The settled state; empties `flagQueue` and journals the decisions.
 */
export function settleFlags(state: State): void {
  for (const id of state.work.flagQueue) {
    if (state.work.ended.has(id)) continue;
    if (
      state.template[id].selectedRules?.has(state.local[id]) &&
      !isSelectedRule(state, id)
    )
      continue;
    const result = renewDecision(state, id);
    if (result === undefined) continue;
    const decision =
      result === THREW ? isVisibleFlag(state, id) : result === true;
    if (decision === state.solved[id]) continue;
    journalWrite(state, 'solved', id);
    state.solved[id] = decision;
    markChanged(state, id);
  }
  state.work.flagQueue.clear();
}
/** A rule that throws contributes nothing: `visible` then stays true, `readOnly` and `disabled` stay false. */
function isVisibleFlag(state: State, id: number): boolean {
  const graph = state.template[id];
  const local = state.local[id];
  const name = graph.flagNames?.get(local);
  return name
    ? name === CONTROL_KEY.visible
    : graph.flagOf[graph.owner[local]] === local;
}
