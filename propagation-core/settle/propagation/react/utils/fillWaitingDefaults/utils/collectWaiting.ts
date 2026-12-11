import { EMPTY_LIST } from '../../../../constants/empty';
import type { FillState } from '../types/fillState';

/**
 * The unfilled fields that reach a field in the waiting relation (its transitive predecessors): the only fields
 * whose candidacy filling it can change besides itself (MODEL 253, T10). The walk's stack and the result are created
 * with their first entry, so a field nothing waits on allocates nothing.
 * @param state - The fill's state, before the field's removal; `walk` and `seenAt` mark the walk.
 * @param id - The field about to be filled.
 * @returns The predecessors' positions; the shared empty list when there is none.
 */
export function collectWaiting(state: FillState, id: number): readonly number[] {
  let out: number[] | undefined;
  let stack: number[] | undefined;
  const stamp = ++state.walk;
  for (let at: number | undefined = id; at !== undefined; at = stack?.pop()) {
    const waiters = state.into.get(at);
    if (waiters === undefined) continue;
    for (const p of waiters) {
      const v = state.at.get(p)!;
      if (state.seenAt[v] === stamp || !state.inP.has(p)) continue;
      state.seenAt[v] = stamp;
      (out ??= []).push(v);
      (stack ??= []).push(p);
    }
  }
  return out ?? EMPTY_LIST;
}
