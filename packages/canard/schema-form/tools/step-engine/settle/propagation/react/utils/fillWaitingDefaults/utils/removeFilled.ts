import { EMPTY_LIST } from '../../../../constants/empty';
import type { Form } from '../../../../types/form';
import type { FillState } from '../types/fillState';
import { collectGateStart } from './collectGateStart';
import { linkWaits } from './linkWaits';
import { reachMembers } from './reachMembers';
import { setCandidate } from './readiness/setCandidate';

/**
 * Removes a filled field from P by contraction: each edge into it is replaced by the members first met through it,
 * which keeps reachability among the remaining fields, so the groups and the group graph stay as built.
 * @param form - The mounted form; read for the search through the field.
 * @param state - The fill's state; the field's flag, `inP`, `direct` and `into` change.
 * @param v - The filled field's position.
 */
export function removeFilled(form: Form, state: FillState, v: number) {
  const { inP, direct, into } = state;
  const id = state.fields[v];
  setCandidate(state, v, false);
  inP.delete(id);
  const predecessors = into.get(id);
  const through = predecessors?.size ? reachMembers(form, inP, collectGateStart(form, id, false), id) : EMPTY_LIST;
  for (const p of predecessors ?? EMPTY_LIST) {
    if (!inP.has(p)) continue;
    const next = (direct.get(p) ?? EMPTY_LIST).filter((q) => q !== id);
    for (const r of through) if (r !== p && !next.includes(r)) next.push(r);
    linkWaits(direct, into, p, next);
  }
  into.delete(id);
  direct.delete(id);
}
