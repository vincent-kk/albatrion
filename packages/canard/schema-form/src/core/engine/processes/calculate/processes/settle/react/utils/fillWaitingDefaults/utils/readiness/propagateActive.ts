import { EMPTY_LIST } from '../../../../../../../structures/state/constants/empty';
import type { FillState } from '../../types/fillState';

/**
 * Settles a group's activity after its candidate count changed: active(g) = has(g) > 0 or count(g) > 0. A flip moves
 * the count of each direct predecessor group by one and continues only through the predecessors that flip in turn;
 * a predecessor whose count reaches 0 pushes its candidates as ready.
 * @param fillState - The fill's state; `active`, `count` and `ready` change.
 * @param groupIndex - The group whose candidate count changed.
 */
export function propagateActive(fillState: FillState, groupIndex: number) {
  const { has, active, count, predecessorGroups, memberAt, memberEnd, candidate } = fillState;
  let stack: number[] | undefined;
  for (let currentGroup: number | undefined = groupIndex; currentGroup !== undefined; currentGroup = stack?.pop()) {
    const now = has[currentGroup] > 0 || count[currentGroup] > 0 ? 1 : 0;
    if (now === active[currentGroup]) continue;
    active[currentGroup] = now;
    for (const predecessorGroup of predecessorGroups[currentGroup] ?? EMPTY_LIST) {
      count[predecessorGroup] += now ? 1 : -1;
      if (count[predecessorGroup] === 0)
        for (let index = predecessorGroup > 0 ? memberEnd[predecessorGroup - 1] : 0; index < memberEnd[predecessorGroup]; index++)
          if (candidate[memberAt[index]]) fillState.ready.push(memberAt[index]);
      (stack ??= []).push(predecessorGroup);
    }
  }
}
