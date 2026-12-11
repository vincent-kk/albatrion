import type { FillState } from '../../types/fillState';
import { pushReady } from './pushReady';

/**
 * Settles a group's activity after its candidate count changed: active(g) = has(g) > 0 or count(g) > 0. A flip moves
 * the count of each direct predecessor group by one and continues only through the predecessors that flip in turn;
 * a predecessor whose count reaches 0 pushes its candidates as ready.
 * @param state - The fill's state; `active`, `count` and `ready` change.
 * @param g - The group whose candidate count changed.
 */
export function propagateActive(state: FillState, g: number) {
  const { has, active, count, pred, members, candidate } = state;
  const stack = [g];
  while (stack.length) {
    const h = stack.pop()!;
    const now = has[h] > 0 || count[h] > 0 ? 1 : 0;
    if (now === active[h]) continue;
    active[h] = now;
    for (const p of pred[h]) {
      count[p] += now ? 1 : -1;
      if (count[p] === 0)
        for (const v of members[p]) if (candidate[v]) pushReady(state, v);
      stack.push(p);
    }
  }
}
