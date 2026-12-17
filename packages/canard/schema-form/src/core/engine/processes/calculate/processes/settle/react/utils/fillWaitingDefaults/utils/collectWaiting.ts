import { EMPTY_LIST } from '../../../../../../structures/state/constants/empty';
import type { FillState } from '../types/fillState';

/**
 * The unfilled fields that reach a field in the waiting relation (its transitive predecessors): the only fields
 * whose candidacy filling it can change besides itself (MODEL 253, T10). The walk's stack and the result are created
 * with their first entry, so a field nothing waits on allocates nothing.
 * @param fillState - The fill's state, before the field's removal; `walk` and `seenAt` mark the walk.
 * @param id - The field about to be filled.
 * @returns The predecessors' positions; the shared empty list when there is none.
 */
export function collectWaiting(fillState: FillState, id: number): readonly number[] {
  let out: number[] | undefined;
  let stack: number[] | undefined;
  const stamp = ++fillState.walk;
  for (let at: number | undefined = id; at !== undefined; at = stack?.pop()) {
    const waiters = fillState.into.get(at);
    if (waiters === undefined) continue;
    for (const field of waiters) {
      const position = fillState.at.get(field)!;
      if (fillState.seenAt[position] === stamp || !fillState.unfilledFields.has(field)) continue;
      fillState.seenAt[position] = stamp;
      (out ??= []).push(position);
      (stack ??= []).push(field);
    }
  }
  return out ?? EMPTY_LIST;
}
