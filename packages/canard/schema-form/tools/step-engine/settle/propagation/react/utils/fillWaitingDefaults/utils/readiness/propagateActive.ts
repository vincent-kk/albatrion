import { EMPTY_LIST } from '../../../../../constants/empty';
import type { FillState } from '../../types/fillState';
import { pushByRank } from '../../../../../utils/queue/pushByRank';

/**
 * Settles a group's activity after its candidate count changed: active(g) = has(g) > 0 or count(g) > 0. A flip moves
 * the count of each direct predecessor group by one and continues only through the predecessors that flip in turn;
 * a predecessor whose count reaches 0 pushes its candidates as ready.
 * @param state - The fill's state; `active`, `count` and `ready` change.
 * @param g - The group whose candidate count changed.
 */
export function propagateActive(state: FillState, g: number) {
  const { has, active, count, pred, memberAt, memberEnd, candidate } = state;
  let stack: number[] | undefined;
  for (let h: number | undefined = g; h !== undefined; h = stack?.pop()) {
    const now = has[h] > 0 || count[h] > 0 ? 1 : 0;
    if (now === active[h]) continue;
    active[h] = now;
    for (const p of pred[h] ?? EMPTY_LIST) {
      count[p] += now ? 1 : -1;
      if (count[p] === 0)
        for (let k = p > 0 ? memberEnd[p - 1] : 0; k < memberEnd[p]; k++)
          if (candidate[memberAt[k]]) pushByRank(state.ready, state.order, memberAt[k]);
      (stack ??= []).push(p);
    }
  }
}
