import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { State } from '../../../../../../structures/state/types/state';
import { THREW } from '../../../../constants/threw';
import { markChanged } from '../../../../utils/cells/markChanged';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { renewDecision } from '../../decision/renewDecision';
import { isSelectedFlag } from '../isSelectedFlag';

/**
 * Decide one presentation rule on the settled values.
 * @param state - The settled state; journals the decision.
 * @param id - A reached presentation rule; one of a hidden field, or that no selected declaration states, does not run.
 */
export function settleFlag(state: State, id: number): void {
  const { owner, selectedRules } = state.template[id];
  const local = state.local[id];
  const isAttached = selectedRules?.has(local)
    ? isSelectedFlag(state, id)
    : state.live[state.instanceMap[id][owner[local]]];
  if (!isAttached) return;
  const result = renewDecision(state, id);
  if (result === undefined) return;
  const decision = result === THREW ? isVisibleFlag(state, id) : result === true;
  if (decision === state.solved[id]) return;
  journalWrite(state, 'solved', id);
  state.solved[id] = decision;
  markChanged(state, id);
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
