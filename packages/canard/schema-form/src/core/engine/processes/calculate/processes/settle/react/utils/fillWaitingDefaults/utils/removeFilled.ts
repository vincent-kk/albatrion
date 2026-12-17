import { EMPTY_LIST } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import type { FillState } from '../types/fillState';
import { collectGateStart } from './collectGateStart';
import { linkWaits } from './linkWaits';
import { reachMembers } from './reachMembers';
import { setCandidate } from './readiness/setCandidate';

/**
 * Removes a filled field from P by contraction: each edge into it is replaced by the members first met through it,
 * which keeps reachability among the remaining fields, so the groups and the group graph stay as built.
 * @param state - The mounted state; read for the search through the field.
 * @param fillState - The fill's state; the field's flag, `unfilledFields`, `direct` and `into` change.
 * @param position - The filled field's position.
 */
export function removeFilled(state: State, fillState: FillState, position: number) {
  const { unfilledFields, direct, into } = fillState;
  const id = fillState.fields[position];
  setCandidate(fillState, position, false);
  unfilledFields.delete(id);
  const predecessors = into.get(id);
  const through = predecessors?.size ? reachMembers(state, unfilledFields, collectGateStart(state, id, false), id) : EMPTY_LIST;
  for (const predecessor of predecessors ?? EMPTY_LIST) {
    if (!unfilledFields.has(predecessor)) continue;
    const next = (direct.get(predecessor) ?? EMPTY_LIST).filter((waitedField) => waitedField !== id);
    for (const dependency of through) if (dependency !== predecessor && !next.includes(dependency)) next.push(dependency);
    linkWaits(direct, into, predecessor, next);
  }
  into.delete(id);
  direct.delete(id);
}
